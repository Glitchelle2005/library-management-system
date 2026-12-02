import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto';
import { PayFineDto } from './dto/pay-fine.dto';
import { calculateFine, DEFAULT_FINE_RATE_PER_DAY } from './fine-calculator';

const DEFAULT_LOAN_DAYS = 14;

const BORROW_INCLUDE = {
  book: {
    select: {
      id: true,
      title: true,
      author: true,
      isbn: true,
      availableCopies: true,
      totalCopies: true,
    },
  },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
};

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateBorrowRequestDto) {
    const requestedIds = new Set<number>();
    if (dto.bookId) {
      requestedIds.add(dto.bookId);
    }
    if (Array.isArray(dto.bookIds)) {
      for (const id of dto.bookIds) {
        requestedIds.add(id);
      }
    }

    const bookIds = Array.from(requestedIds);
    if (bookIds.length === 0) {
      throw new BadRequestException(
        'Provide bookId or a non-empty bookIds array from your reading list.',
      );
    }

    const books = await this.prisma.book.findMany({
      where: { id: { in: bookIds } },
    });

    if (books.length !== bookIds.length) {
      const foundIds = new Set(books.map((b) => b.id));
      const missing = bookIds.filter((id) => !foundIds.has(id));
      throw new NotFoundException(`Book(s) not found: ${missing.join(', ')}`);
    }

    const dueDate = dto.dueDate
      ? new Date(dto.dueDate)
      : new Date(Date.now() + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000);

    const createdRequests = await this.prisma.$transaction(
      bookIds.map((bookId) =>
        this.prisma.borrowRequest.create({
          data: {
            userId,
            bookId,
            status: BorrowStatus.PENDING,
            dueDate,
            notes: dto.notes,
          },
          include: BORROW_INCLUDE,
        }),
      ),
    );

    if (dto.bookId && (!dto.bookIds || dto.bookIds.length === 0)) {
      return createdRequests[0];
    }

    return {
      count: createdRequests.length,
      requests: createdRequests,
    };
  }

  async findAll(status?: BorrowStatus) {
    return this.prisma.borrowRequest.findMany({
      where: status ? { status } : undefined,
      include: BORROW_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByUser(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      include: BORROW_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const request = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: BORROW_INCLUDE,
    });

    if (!request) {
      throw new NotFoundException(`BorrowRequest #${id} not found`);
    }

    return request;
  }

  async updateStatus(id: number, dto: UpdateBorrowRequestDto) {
    const existing = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: { book: true },
    });

    if (!existing) {
      throw new NotFoundException(`BorrowRequest #${id} not found`);
    }

    const updateData: {
      status: BorrowStatus;
      dueDate?: Date;
      returnedAt?: Date;
      fineAmount?: number;
      notes?: string;
    } = {
      status: dto.status,
    };

    if (dto.notes !== undefined) {
      updateData.notes = dto.notes;
    }

    if (dto.dueDate) {
      updateData.dueDate = new Date(dto.dueDate);
    }

    if (
      dto.status === BorrowStatus.APPROVED &&
      existing.status !== BorrowStatus.APPROVED
    ) {
      if (existing.book.availableCopies <= 0) {
        throw new BadRequestException(
          `No available copies left for "${existing.book.title}".`,
        );
      }
      if (!existing.dueDate && !updateData.dueDate) {
        updateData.dueDate = new Date(
          Date.now() + DEFAULT_LOAN_DAYS * 24 * 60 * 60 * 1000,
        );
      }

      await this.prisma.book.update({
        where: { id: existing.bookId },
        data: {
          availableCopies: { decrement: 1 },
        },
      });
    }

    if (dto.status === BorrowStatus.RETURNED) {
      const returnDate = dto.returnDate ? new Date(dto.returnDate) : new Date();
      const effectiveDueDate =
        updateData.dueDate || existing.dueDate || existing.requestedAt;
      const ratePerDay = dto.ratePerDay ?? DEFAULT_FINE_RATE_PER_DAY;

      updateData.returnedAt = returnDate;
      updateData.fineAmount = calculateFine(
        effectiveDueDate,
        returnDate,
        ratePerDay,
      );

      if (existing.status === BorrowStatus.APPROVED) {
        const nextCopies = Math.min(
          existing.book.totalCopies,
          existing.book.availableCopies + 1,
        );
        await this.prisma.book.update({
          where: { id: existing.bookId },
          data: { availableCopies: nextCopies },
        });
      }
    }

    return this.prisma.borrowRequest.update({
      where: { id },
      data: updateData,
      include: BORROW_INCLUDE,
    });
  }

  /**
   * Stretch: Server-side verified online fine payment via Paystack or Stripe sandbox.
   */
  async payFine(
    id: number,
    user: { id: number; role: Role },
    dto: PayFineDto,
  ) {
    const existing = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: BORROW_INCLUDE,
    });

    if (!existing) {
      throw new NotFoundException(`BorrowRequest #${id} not found`);
    }

    if (existing.userId !== user.id && user.role !== Role.LIBRARIAN) {
      throw new ForbiddenException(
        'You can only pay fines on your own borrow requests.',
      );
    }

    if (existing.fineAmount <= 0) {
      throw new BadRequestException('This borrow request has no overdue fine.');
    }

    if (existing.finePaid) {
      throw new BadRequestException('This fine has already been paid.');
    }

    const verified = await this.verifySandboxPayment(
      dto.provider,
      dto.reference,
      existing.fineAmount,
    );

    if (!verified) {
      throw new BadRequestException(
        `Payment verification failed for ${dto.provider} reference "${dto.reference}".`,
      );
    }

    return this.prisma.borrowRequest.update({
      where: { id },
      data: {
        finePaid: true,
        paymentRef: `${dto.provider}:${dto.reference}`,
      },
      include: BORROW_INCLUDE,
    });
  }

  private async verifySandboxPayment(
    provider: 'stripe' | 'paystack',
    reference: string,
    expectedAmount: number,
  ): Promise<boolean> {
    if (provider === 'paystack' && process.env.PAYSTACK_SECRET_KEY) {
      const response = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          },
        },
      );
      if (!response.ok) return false;
      const body = (await response.json()) as {
        status?: boolean;
        data?: { status?: string; amount?: number };
      };
      return (
        body.status === true &&
        body.data?.status === 'success' &&
        (body.data?.amount ?? 0) >= Math.round(expectedAmount * 100)
      );
    }

    if (provider === 'stripe' && process.env.STRIPE_SECRET_KEY) {
      const response = await fetch(
        `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(reference)}`,
        {
          headers: {
            Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          },
        },
      );
      if (!response.ok) return false;
      const body = (await response.json()) as {
        status?: string;
        amount_received?: number;
      };
      return (
        body.status === 'succeeded' &&
        (body.amount_received ?? 0) >= Math.round(expectedAmount * 100)
      );
    }

    // Local sandbox verification fallback when API secret keys are not configured
    return /^(pi_test_|psk_test_|sandbox_)[a-zA-Z0-9_-]{6,}$/.test(reference);
  }
}
