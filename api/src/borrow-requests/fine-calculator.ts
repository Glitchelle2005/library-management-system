export const DEFAULT_FINE_RATE_PER_DAY = 1.0;

/**
 * Pure, typed function that computes an overdue return fine.
 *
 * @param dueDate - The scheduled due date for the borrowed book.
 * @param returnDate - The actual return date of the book.
 * @param ratePerDay - Daily overdue fine rate (defaults to 1.0).
 * @returns The calculated fine rounded to 2 decimal places (0 if returned on time or early).
 */
export function calculateFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay: number = DEFAULT_FINE_RATE_PER_DAY,
): number {
  if (!(dueDate instanceof Date) || Number.isNaN(dueDate.getTime())) {
    throw new Error('dueDate must be a valid Date');
  }

  if (!(returnDate instanceof Date) || Number.isNaN(returnDate.getTime())) {
    throw new Error('returnDate must be a valid Date');
  }

  if (typeof ratePerDay !== 'number' || Number.isNaN(ratePerDay) || ratePerDay < 0) {
    throw new Error('ratePerDay must be a non-negative number');
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const diffMs = returnDate.getTime() - dueDate.getTime();

  if (diffMs <= 0) {
    return 0;
  }

  const daysLate = Math.ceil(diffMs / msPerDay);
  return Number((daysLate * ratePerDay).toFixed(2));
}
