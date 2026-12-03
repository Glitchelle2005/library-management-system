import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Role } from '@prisma/client';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BookingsService (Unit)', () => {
  let service: BookingsService;
  let prismaMock: {
    space: { findUnique: jest.Mock; findMany: jest.Mock };
    booking: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(() => {
    prismaMock = {
      space: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      booking: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    service = new BookingsService(prismaMock as unknown as PrismaService);
  });

  it('creates a confirmed booking when no overlap exists', async () => {
    prismaMock.space.findUnique.mockResolvedValue({ id: 1, name: 'Quiet Study Room A' });
    prismaMock.booking.findFirst.mockResolvedValue(null);
    prismaMock.booking.create.mockResolvedValue({
      id: 10,
      userId: 5,
      spaceId: 1,
      date: '2026-12-10',
      status: BookingStatus.CONFIRMED,
    });

    const result = await service.create(5, {
      spaceId: 1,
      date: '2026-12-10',
      startTime: '09:00',
      endTime: '11:00',
    });

    expect(prismaMock.booking.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          spaceId: 1,
          status: { not: BookingStatus.CANCELLED },
        }),
      }),
    );
    expect(result.status).toBe(BookingStatus.CONFIRMED);
  });

  it('throws ConflictException when the space is already booked in an overlapping window', async () => {
    prismaMock.space.findUnique.mockResolvedValue({ id: 1, name: 'Quiet Study Room A' });
    prismaMock.booking.findFirst.mockResolvedValue({
      id: 99,
      spaceId: 1,
      status: BookingStatus.CONFIRMED,
    });

    await expect(
      service.create(5, {
        spaceId: 1,
        date: '2026-12-10',
        startTime: '10:00',
        endTime: '12:00',
      }),
    ).rejects.toThrow(ConflictException);

    expect(prismaMock.booking.create).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when endTime is not after startTime', async () => {
    prismaMock.space.findUnique.mockResolvedValue({ id: 1, name: 'Quiet Study Room A' });

    await expect(
      service.create(5, {
        spaceId: 1,
        date: '2026-12-10',
        startTime: '14:00',
        endTime: '13:00',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when the requested space does not exist', async () => {
    prismaMock.space.findUnique.mockResolvedValue(null);

    await expect(
      service.create(5, {
        spaceId: 999,
        date: '2026-12-10',
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('prevents a patron from cancelling another user booking', async () => {
    prismaMock.booking.findUnique.mockResolvedValue({
      id: 12,
      userId: 99,
      status: BookingStatus.CONFIRMED,
    });

    await expect(
      service.cancelBooking(12, { id: 5, role: Role.PATRON }),
    ).rejects.toThrow(ForbiddenException);
  });
});
