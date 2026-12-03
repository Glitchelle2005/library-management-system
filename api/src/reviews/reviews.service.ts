import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

const REVIEW_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      role: true,
    },
  },
};

export function summarizeRatings(ratings: number[]) {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (ratings.length === 0) {
    return {
      averageRating: null as number | null,
      reviewCount: 0,
      distribution,
    };
  }

  let total = 0;
  for (const r of ratings) {
    total += r;
    if (distribution[r] !== undefined) {
      distribution[r] += 1;
    }
  }

  return {
    averageRating: Number((total / ratings.length).toFixed(1)),
    reviewCount: ratings.length,
    distribution,
  };
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByBook(bookId: number) {
    const book = await this.prisma.book.findUnique({ where: { id: bookId } });
    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }

    const reviews = await this.prisma.review.findMany({
      where: { bookId },
      include: REVIEW_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    const summary = summarizeRatings(reviews.map((r) => r.rating));

    return {
      bookId,
      ...summary,
      reviews,
    };
  }

  async createForBook(bookId: number, userId: number, dto: CreateReviewDto) {
    const book = await this.prisma.book.findUnique({ where: { id: bookId } });
    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }

    const existing = await this.prisma.review.findFirst({
      where: { bookId, userId },
    });

    if (existing) {
      return this.prisma.review.update({
        where: { id: existing.id },
        data: {
          rating: dto.rating,
          comment: dto.comment?.trim() ?? existing.comment,
        },
        include: REVIEW_INCLUDE,
      });
    }

    return this.prisma.review.create({
      data: {
        bookId,
        userId,
        rating: dto.rating,
        comment: dto.comment?.trim() || null,
      },
      include: REVIEW_INCLUDE,
    });
  }

  async update(
    reviewId: number,
    user: { id: number; role: Role },
    dto: UpdateReviewDto,
  ) {
    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!existing) {
      throw new NotFoundException(`Review #${reviewId} not found`);
    }

    if (existing.userId !== user.id && user.role !== Role.LIBRARIAN) {
      throw new ForbiddenException('You can only edit your own reviews.');
    }

    return this.prisma.review.update({
      where: { id: reviewId },
      data: {
        ...(dto.rating !== undefined ? { rating: dto.rating } : {}),
        ...(dto.comment !== undefined ? { comment: dto.comment.trim() } : {}),
      },
      include: REVIEW_INCLUDE,
    });
  }

  async remove(reviewId: number, user: { id: number; role: Role }) {
    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!existing) {
      throw new NotFoundException(`Review #${reviewId} not found`);
    }

    if (existing.userId !== user.id && user.role !== Role.LIBRARIAN) {
      throw new ForbiddenException('You can only delete your own reviews.');
    }

    await this.prisma.review.delete({ where: { id: reviewId } });
    return { deleted: true, id: reviewId };
  }
}
