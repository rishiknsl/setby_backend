'use strict';

/**
 * Generate an EMI schedule by stepping through the goal duration at a fixed
 * interval. The first payment lands on startDate + emiIntervalDays, then
 * every emiIntervalDays thereafter until endDate. If the interval exceeds
 * the duration a single payment is placed on the end date.
 *
 * All amounts are integer minor units (paise).
 */
const generateEmiSchedule = ({ startDate, durationDays, emiIntervalDays, targetAmountMinor }) => {
  const start = new Date(startDate);
  const endDate = new Date(start);
  endDate.setDate(endDate.getDate() + durationDays);
  const target = Number(targetAmountMinor);

  const slots = [];
  const cursor = new Date(start);
  cursor.setDate(cursor.getDate() + emiIntervalDays);

  while (cursor <= endDate) {
    slots.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + emiIntervalDays);
  }

  if (!slots.length) slots.push(new Date(endDate));

  const count = slots.length;
  const baseAmount = Math.ceil(target / count);

  return slots.map((date, idx) => ({
    due_date: date.toISOString().split('T')[0],
    amount_minor: idx < count - 1 ? baseAmount : target - baseAmount * (count - 1),
  }));
};

module.exports = { generateEmiSchedule };
