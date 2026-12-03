import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ReviewsService, summarizeRatings } from './reviews.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ReviewsService (Unit)', () => {
  let service: ReviewsService;
  let prismaMock: {
    book: { findUnique: jest.Mock };
    review: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };

  beforeEach(() => {
    prismaMock = {
      book: { findUnique: jest.fn() },
      review: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    service = new ReviewsService(prismaMock as unknown as PrismaService);
  });

  it('computes accurate average ratings and star distribution', () => {
    const summary = summarizeRatings([5, 4, 5, 3]);
    expect(summary.averageRating).toBe(4.3);
    expect(summary.reviewCount).toBe(4);
    expect(summary.distribution).toEqual({ 1: 0, 2: 0, 3: 1, 4: 1, 5: 2 });
  });

  it('returns null averageRating when there are no reviews', () => {
    const summary = summarizeRatings([]);
    expect(summary.averageRating).toBeNull();
    expect(summary.reviewCount).toBe(0);
  });

  it('creates a new review when the user has not reviewed the book yet', async () => {
    prismaMock.book.findUnique.mockResolvedValue({ id: 1, title: 'Dune' });
    prismaMock.review.findFirst.mockResolvedValue(null);
    prismaMock.review.create.mockResolvedValue({
      id: 1,
      bookId: 1,
      userId: 5,
      rating: 5,
      comment: 'Masterpiece!',
    });

    const created = await service.createForBook(1, 5, {
      rating: 5,
      comment: 'Masterpiece!',
    });

    expect(created.rating).toBe(5);
    expect(prismaMock.review.create).toHaveBeenCalled();
  });

  it('prevents a patron from deleting someone else review', async () => {
    prismaMock.review.findUnique.mockResolvedValue({
      id: 10,
      userId: 99,
      bookId: 1,
      rating: 4,
    });

    await expect(
      service.remove(10, { id: 5, role: Role.PATRON }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows a LIBRARIAN to moderate/delete any review', async () => {
    prismaMock.review.findUnique.mockResolvedValue({
      id: 10,
      userId: 99,
      bookId: 1,
      rating: 1,
    });
    prismaMock.review.delete.mockResolvedValue({ id: 10 });

    const res = await service.remove(10, { id: 1, role: Role.LIBRARIAN });
    expect(res).toEqual({ deleted: true, id: 10 });
  });

  it('throws NotFoundException when fetching reviews for a missing book', async () => {
    prismaMock.book.findUnique.mockResolvedValue(null);
    await expect(service.findByBook(404)).rejects.toThrow(NotFoundException);
  });
});
