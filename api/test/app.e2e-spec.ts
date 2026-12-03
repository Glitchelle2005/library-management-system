import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as bcrypt from 'bcrypt';
import { BookingStatus, BorrowStatus, Role } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Library Management System API (E2E)', () => {
  let app: INestApplication;

  let patronToken: string;
  let librarianToken: string;

  const usersStore = new Map<number, any>();
  const booksStore = new Map<number, any>();
  const spacesStore = new Map<number, any>();
  const bookingsStore: any[] = [];
  const borrowRequestsStore: any[] = [];
  const reviewsStore: any[] = [];
  let nextId = 100;

  const prismaMock = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    user: {
      findUnique: jest.fn(({ where }) => {
        if (where.id !== undefined) return Promise.resolve(usersStore.get(where.id) || null);
        if (where.email !== undefined) {
          for (const u of usersStore.values()) {
            if (u.email === where.email) return Promise.resolve(u);
          }
        }
        return Promise.resolve(null);
      }),
      create: jest.fn(({ data }) => {
        const id = ++nextId;
        const user = { id, createdAt: new Date(), updatedAt: new Date(), ...data };
        usersStore.set(id, user);
        return Promise.resolve(user);
      }),
    },
    book: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(booksStore.get(where.id) || null),
      ),
      findMany: jest.fn(({ where }) => {
        const ids: number[] | undefined = where?.id?.in;
        const list = Array.from(booksStore.values());
        return Promise.resolve(ids ? list.filter((b) => ids.includes(b.id)) : list);
      }),
      update: jest.fn(({ where, data }) => {
        const book = booksStore.get(where.id);
        if (!book) return Promise.resolve(null);
        if (data.availableCopies?.decrement) {
          book.availableCopies -= data.availableCopies.decrement;
        } else if (typeof data.availableCopies === 'number') {
          book.availableCopies = data.availableCopies;
        }
        return Promise.resolve(book);
      }),
    },
    space: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(spacesStore.get(where.id) || null),
      ),
      findMany: jest.fn(() => Promise.resolve(Array.from(spacesStore.values()))),
    },
    booking: {
      findFirst: jest.fn(({ where }) => {
        const match = bookingsStore.find((b) => {
          if (b.spaceId !== where.spaceId) return false;
          if (where.status?.not && b.status === where.status.not) return false;
          if (where.startTime?.lt && !(b.startTime < where.startTime.lt)) return false;
          if (where.endTime?.gt && !(b.endTime > where.endTime.gt)) return false;
          return true;
        });
        return Promise.resolve(match || null);
      }),
      findMany: jest.fn(({ where } = {}) => {
        const list = where?.userId
          ? bookingsStore.filter((b) => b.userId === where.userId)
          : bookingsStore;
        return Promise.resolve(list);
      }),
      create: jest.fn(({ data }) => {
        const booking = {
          id: ++nextId,
          ...data,
          space: spacesStore.get(data.spaceId),
          user: usersStore.get(data.userId),
          createdAt: new Date(),
        };
        bookingsStore.push(booking);
        return Promise.resolve(booking);
      }),
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(bookingsStore.find((b) => b.id === where.id) || null),
      ),
      update: jest.fn(({ where, data }) => {
        const booking = bookingsStore.find((b) => b.id === where.id);
        Object.assign(booking, data);
        return Promise.resolve(booking);
      }),
    },
    borrowRequest: {
      create: jest.fn(({ data }) => {
        const req = {
          id: ++nextId,
          requestedAt: new Date(),
          fineAmount: 0,
          finePaid: false,
          ...data,
          book: booksStore.get(data.bookId),
          user: usersStore.get(data.userId),
        };
        borrowRequestsStore.push(req);
        return Promise.resolve(req);
      }),
      findMany: jest.fn(({ where } = {}) => {
        let list = borrowRequestsStore;
        if (where?.userId) list = list.filter((r) => r.userId === where.userId);
        if (where?.status) list = list.filter((r) => r.status === where.status);
        return Promise.resolve(list);
      }),
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(borrowRequestsStore.find((r) => r.id === where.id) || null),
      ),
      update: jest.fn(({ where, data }) => {
        const req = borrowRequestsStore.find((r) => r.id === where.id);
        Object.assign(req, data);
        return Promise.resolve(req);
      }),
    },
    review: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve(reviewsStore.filter((r) => r.bookId === where.bookId)),
      ),
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          reviewsStore.find(
            (r) => r.bookId === where.bookId && r.userId === where.userId,
          ) || null,
        ),
      ),
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(reviewsStore.find((r) => r.id === where.id) || null),
      ),
      create: jest.fn(({ data }) => {
        const rev = {
          id: ++nextId,
          ...data,
          user: usersStore.get(data.userId),
          createdAt: new Date(),
        };
        reviewsStore.push(rev);
        return Promise.resolve(rev);
      }),
      update: jest.fn(({ where, data }) => {
        const rev = reviewsStore.find((r) => r.id === where.id);
        Object.assign(rev, data);
        return Promise.resolve(rev);
      }),
      delete: jest.fn(({ where }) => {
        const idx = reviewsStore.findIndex((r) => r.id === where.id);
        const [removed] = reviewsStore.splice(idx, 1);
        return Promise.resolve(removed);
      }),
    },
  };

  beforeAll(async () => {
    const hashedPassword = await bcrypt.hash('Password123!', 4);

    usersStore.set(1, {
      id: 1,
      email: 'patron@test.org',
      name: 'Test Patron',
      password: hashedPassword,
      role: Role.PATRON,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    usersStore.set(2, {
      id: 2,
      email: 'librarian@test.org',
      name: 'Test Librarian',
      password: hashedPassword,
      role: Role.LIBRARIAN,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    booksStore.set(1, {
      id: 1,
      title: 'Dune',
      author: 'Frank Herbert',
      availableCopies: 3,
      totalCopies: 4,
      genreId: 1,
      reviews: [],
    });
    spacesStore.set(1, {
      id: 1,
      name: 'Quiet Study Room A',
      capacity: 2,
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    const patronLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'patron@test.org', password: 'Password123!' })
      .expect(200);
    patronToken = patronLogin.body.access_token;

    const librarianLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'librarian@test.org', password: 'Password123!' })
      .expect(200);
    librarianToken = librarianLogin.body.access_token;
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('Health & Auth', () => {
    it('GET /health returns ok status', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.body.status).toBe('ok');
    });

    it('POST /auth/login rejects invalid credentials with 401', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'patron@test.org', password: 'WrongPassword!' })
        .expect(401);
    });
  });

  describe('Role-Based Access Control (RBAC)', () => {
    it('blocks unauthenticated requests to admin routes with 401', async () => {
      await request(app.getHttpServer()).get('/borrow-requests').expect(401);
      await request(app.getHttpServer()).get('/bookings').expect(401);
    });

    it('blocks PATRON accounts from LIBRARIAN admin routes with 403', async () => {
      await request(app.getHttpServer())
        .get('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/bookings')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(403);
    });

    it('allows LIBRARIAN accounts to access admin routes with 200', async () => {
      await request(app.getHttpServer())
        .get('/borrow-requests')
        .set('Authorization', `Bearer ${librarianToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .get('/bookings')
        .set('Authorization', `Bearer ${librarianToken}`)
        .expect(200);
    });
  });

  describe('Space Bookings & Conflict Detection', () => {
    it('creates a space booking when slot is available', async () => {
      const res = await request(app.getHttpServer())
        .post('/bookings')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          spaceId: 1,
          date: '2026-12-20',
          startTime: '09:00',
          endTime: '11:00',
        })
        .expect(201);

      expect(res.body.status).toBe(BookingStatus.CONFIRMED);
      expect(res.body.spaceId).toBe(1);
    });

    it('returns 409 Conflict when attempting an overlapping booking', async () => {
      await request(app.getHttpServer())
        .post('/bookings')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          spaceId: 1,
          date: '2026-12-20',
          startTime: '10:00',
          endTime: '12:00',
        })
        .expect(409);
    });

    it('returns 400 Bad Request when endTime is before startTime', async () => {
      await request(app.getHttpServer())
        .post('/bookings')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          spaceId: 1,
          date: '2026-12-21',
          startTime: '15:00',
          endTime: '14:00',
        })
        .expect(400);
    });
  });

  describe('Borrow Requests & Automatic Late-Return Fine Calculation', () => {
    let createdRequestId: number;

    it('allows a patron to submit a borrow request from their reading list', async () => {
      const res = await request(app.getHttpServer())
        .post('/borrow-requests')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          bookIds: [1],
          dueDate: '2026-12-01T00:00:00.000Z',
        })
        .expect(201);

      expect(res.body.count).toBe(1);
      createdRequestId = res.body.requests[0].id;
    });

    it('forbids a patron from approving their own borrow request (403)', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${createdRequestId}`)
        .set('Authorization', `Bearer ${patronToken}`)
        .send({ status: BorrowStatus.APPROVED })
        .expect(403);
    });

    it('allows a librarian to approve and then mark returned late with auto-calculated fine', async () => {
      await request(app.getHttpServer())
        .patch(`/borrow-requests/${createdRequestId}`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ status: BorrowStatus.APPROVED })
        .expect(200);

      const returnedRes = await request(app.getHttpServer())
        .patch(`/borrow-requests/${createdRequestId}`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({
          status: BorrowStatus.RETURNED,
          returnDate: '2026-12-05T00:00:00.000Z', // 4 days overdue
          ratePerDay: 2,
        })
        .expect(200);

      expect(returnedRes.body.status).toBe(BorrowStatus.RETURNED);
      expect(returnedRes.body.fineAmount).toBe(8);
    });
  });

  describe('Book Reviews & Star Ratings (Advanced Capstone Feature)', () => {
    let reviewId: number;

    it('rejects out-of-range star ratings (400)', async () => {
      await request(app.getHttpServer())
        .post('/books/1/reviews')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({ rating: 6, comment: 'Too many stars' })
        .expect(400);
    });

    it('allows an authenticated patron to post a review and aggregates ratings', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/books/1/reviews')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({ rating: 5, comment: 'Unforgettable classic!' })
        .expect(201);

      reviewId = createRes.body.id;

      const listRes = await request(app.getHttpServer())
        .get('/books/1/reviews')
        .expect(200);

      expect(listRes.body.averageRating).toBe(5);
      expect(listRes.body.reviewCount).toBe(1);
    });

    it('allows the review author to delete their own review', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/reviews/${reviewId}`)
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(200);

      expect(res.body.deleted).toBe(true);
    });
  });
});
