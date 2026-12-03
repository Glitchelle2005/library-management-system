import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BorrowStatus, Role } from '@prisma/client';
import { BorrowRequestsService } from './borrow-requests.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BorrowRequestsService (Unit)', () => {
  let service: BorrowRequestsService;
  let prismaMock: {
    book: { findMany: jest.Mock; update: jest.Mock };
    borrowRequest: {
      create: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prismaMock = {
      book: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      borrowRequest: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    service = new BorrowRequestsService(prismaMock as unknown as PrismaService);
  });

  it('creates borrow requests for books in a reading list', async () => {
    prismaMock.book.findMany.mockResolvedValue([
      { id: 1, title: 'Dune' },
      { id: 2, title: 'Foundation' },
    ]);
    prismaMock.borrowRequest.create
      .mockResolvedValueOnce({ id: 101, bookId: 1, status: BorrowStatus.PENDING })
      .mockResolvedValueOnce({ id: 102, bookId: 2, status: BorrowStatus.PENDING });

    const result = (await service.create(7, { bookIds: [1, 2] })) as {
      count: number;
      requests: Array<{ id: number }>;
    };

    expect(result.count).toBe(2);
    expect(result.requests).toHaveLength(2);
  });

  it('decrements availableCopies when a librarian approves a pending request', async () => {
    prismaMock.borrowRequest.findUnique.mockResolvedValue({
      id: 1,
      bookId: 10,
      status: BorrowStatus.PENDING,
      dueDate: null,
      book: { id: 10, title: 'Dune', availableCopies: 3, totalCopies: 4 },
    });
    prismaMock.book.update.mockResolvedValue({});
    prismaMock.borrowRequest.update.mockResolvedValue({
      id: 1,
      status: BorrowStatus.APPROVED,
    });

    const updated = await service.updateStatus(1, { status: BorrowStatus.APPROVED });

    expect(prismaMock.book.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { availableCopies: { decrement: 1 } },
    });
    expect(updated.status).toBe(BorrowStatus.APPROVED);
  });

  it('auto-calculates overdue fine and restores copies when returned late', async () => {
    const dueDate = new Date('2026-12-01T00:00:00Z');
    const returnDate = '2026-12-06T00:00:00Z'; // 5 days late

    prismaMock.borrowRequest.findUnique.mockResolvedValue({
      id: 2,
      bookId: 10,
      status: BorrowStatus.APPROVED,
      dueDate,
      requestedAt: new Date('2026-11-17T00:00:00Z'),
      book: { id: 10, title: 'Dune', availableCopies: 2, totalCopies: 4 },
    });
    prismaMock.book.update.mockResolvedValue({});
    prismaMock.borrowRequest.update.mockImplementation(({ data }) =>
      Promise.resolve({ id: 2, ...data }),
    );

    const updated = await service.updateStatus(2, {
      status: BorrowStatus.RETURNED,
      returnDate,
      ratePerDay: 2,
    });

    expect(updated.fineAmount).toBe(10);
    expect(prismaMock.book.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { availableCopies: 3 },
    });
  });

  it('throws NotFoundException when updating a nonexistent borrow request', async () => {
    prismaMock.borrowRequest.findUnique.mockResolvedValue(null);

    await expect(
      service.updateStatus(999, { status: BorrowStatus.APPROVED }),
    ).rejects.toThrow(NotFoundException);
  });

  it('verifies sandbox reference and marks overdue fine paid', async () => {
    prismaMock.borrowRequest.findUnique.mockResolvedValue({
      id: 3,
      userId: 7,
      fineAmount: 5,
      finePaid: false,
    });
    prismaMock.borrowRequest.update.mockResolvedValue({
      id: 3,
      fineAmount: 5,
      finePaid: true,
      paymentRef: 'paystack:psk_test_valid1234',
    });

    const paid = await service.payFine(
      3,
      { id: 7, role: Role.PATRON },
      { provider: 'paystack', reference: 'psk_test_valid1234' },
    );

    expect(paid.finePaid).toBe(true);
  });

  it('rejects invalid sandbox payment reference', async () => {
    prismaMock.borrowRequest.findUnique.mockResolvedValue({
      id: 3,
      userId: 7,
      fineAmount: 5,
      finePaid: false,
    });

    await expect(
      service.payFine(
        3,
        { id: 7, role: Role.PATRON },
        { provider: 'paystack', reference: 'invalid-ref' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
