import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';

const BOOKING_INCLUDE = {
  space: {
    select: {
      id: true,
      name: true,
      capacity: true,
      location: true,
      description: true,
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

function parseTimePoint(dateStr: string | undefined, value: string): Date {
  // If value is already an ISO datetime string (contains 'T' or date part)
  if (value.includes('T') || /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  // Combine YYYY-MM-DD date with HH:mm or HH:mm:ss time
  const normalizedDate = dateStr || new Date().toISOString().slice(0, 10);
  const timeWithSeconds = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  const combined = new Date(`${normalizedDate}T${timeWithSeconds}`);

  if (Number.isNaN(combined.getTime())) {
    throw new BadRequestException(
      `Invalid date/time format: date="${normalizedDate}", time="${value}"`,
    );
  }

  return combined;
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllSpaces() {
    return this.prisma.space.findMany({
      orderBy: { id: 'asc' },
    });
  }

  async create(userId: number, dto: CreateBookingDto) {
    const space = await this.prisma.space.findUnique({
      where: { id: dto.spaceId },
    });

    if (!space) {
      throw new NotFoundException(`Space #${dto.spaceId} not found`);
    }

    const start = parseTimePoint(dto.date, dto.startTime);
    const end = parseTimePoint(dto.date, dto.endTime);

    if (end.getTime() <= start.getTime()) {
      throw new BadRequestException('endTime must be later than startTime.');
    }

    const bookingDate = dto.date || start.toISOString().slice(0, 10);

    // Server-side overlap conflict check via Prisma findFirst
    const existingConflict = await this.prisma.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: { not: BookingStatus.CANCELLED },
        startTime: { lt: end },
        endTime: { gt: start },
      },
    });

    if (existingConflict) {
      throw new ConflictException(
        `Space "${space.name}" is already booked during the requested time window.`,
      );
    }

    return this.prisma.booking.create({
      data: {
        userId,
        spaceId: dto.spaceId,
        date: bookingDate,
        startTime: start,
        endTime: end,
        status: BookingStatus.CONFIRMED,
        notes: dto.notes,
      },
      include: BOOKING_INCLUDE,
    });
  }

  async findAll(filters?: { status?: BookingStatus; spaceId?: number }) {
    return this.prisma.booking.findMany({
      where: {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.spaceId ? { spaceId: filters.spaceId } : {}),
      },
      include: BOOKING_INCLUDE,
      orderBy: [{ startTime: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findByUser(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: BOOKING_INCLUDE,
      orderBy: [{ startTime: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async updateStatus(id: number, dto: UpdateBookingDto) {
    const existing = await this.prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Booking #${id} not found`);
    }

    // If re-confirming a previously cancelled booking, check for conflicts first
    if (
      dto.status === BookingStatus.CONFIRMED &&
      existing.status === BookingStatus.CANCELLED
    ) {
      const conflict = await this.prisma.booking.findFirst({
        where: {
          id: { not: id },
          spaceId: existing.spaceId,
          status: { not: BookingStatus.CANCELLED },
          startTime: { lt: existing.endTime },
          endTime: { gt: existing.startTime },
        },
      });
      if (conflict) {
        throw new ConflictException(
          'Cannot re-confirm booking because another booking now overlaps this time slot.',
        );
      }
    }

    return this.prisma.booking.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: BOOKING_INCLUDE,
    });
  }

  async cancelBooking(id: number, user: { id: number; role: Role }) {
    const existing = await this.prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Booking #${id} not found`);
    }

    if (existing.userId !== user.id && user.role !== Role.LIBRARIAN) {
      throw new ForbiddenException('You can only cancel your own bookings.');
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      include: BOOKING_INCLUDE,
    });
  }
}
