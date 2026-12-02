import { calculateFine, DEFAULT_FINE_RATE_PER_DAY } from './fine-calculator';

describe('calculateFine', () => {
  it('returns 0 for an on-time return (exact due date)', () => {
    const dueDate = new Date('2026-12-10T12:00:00Z');
    const returnDate = new Date('2026-12-10T12:00:00Z');

    expect(calculateFine(dueDate, returnDate, 2)).toBe(0);
  });

  it('returns 0 for an early return (before due date)', () => {
    const dueDate = new Date('2026-12-10T12:00:00Z');
    const returnDate = new Date('2026-12-07T09:00:00Z');

    expect(calculateFine(dueDate, returnDate, 1.5)).toBe(0);
  });

  it('calculates the expected fine for a late return', () => {
    const dueDate = new Date('2026-12-10T00:00:00Z');
    const returnDate = new Date('2026-12-14T00:00:00Z'); // 4 days late

    expect(calculateFine(dueDate, returnDate, 2.5)).toBe(10);
  });

  it('rounds partial overdue days up to the next full day', () => {
    const dueDate = new Date('2026-12-10T00:00:00Z');
    const returnDate = new Date('2026-12-10T02:00:00Z'); // 2 hours late -> 1 day

    expect(calculateFine(dueDate, returnDate, 1.5)).toBe(1.5);
  });

  it('uses the default daily rate when ratePerDay is omitted', () => {
    const dueDate = new Date('2026-12-01T00:00:00Z');
    const returnDate = new Date('2026-12-04T00:00:00Z'); // 3 days late

    expect(calculateFine(dueDate, returnDate)).toBe(3 * DEFAULT_FINE_RATE_PER_DAY);
  });

  it('throws an error when ratePerDay is negative', () => {
    const dueDate = new Date('2026-12-01T00:00:00Z');
    const returnDate = new Date('2026-12-02T00:00:00Z');

    expect(() => calculateFine(dueDate, returnDate, -1)).toThrow(
      'ratePerDay must be a non-negative number',
    );
  });
});
