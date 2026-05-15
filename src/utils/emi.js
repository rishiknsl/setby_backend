'use strict';

/**
 * Generate an EMI schedule for a goal.
 * All amounts are plain numbers (integer paise/minor units).
 */
const generateEmiSchedule = ({ startDate, durationDays, emiFrequency, emiDays, targetAmountMinor }) => {
  const start = new Date(startDate);
  const endDate = new Date(start);
  endDate.setDate(endDate.getDate() + durationDays);
  const target = Number(targetAmountMinor);

  const slots = [];

  if (emiFrequency === 'one_time') {
    slots.push(new Date(start));
  } else if (emiFrequency === 'monthly') {
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    while (cursor <= endDate) {
      for (const day of emiDays) {
        const d = new Date(cursor.getFullYear(), cursor.getMonth(), day);
        if (d >= start && d <= endDate) slots.push(new Date(d));
      }
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else if (emiFrequency === 'weekly') {
    // emiDays: 0=Mon … 6=Sun
    const cursor = new Date(start);
    while (cursor <= endDate) {
      const dow = (cursor.getDay() + 6) % 7;
      if (emiDays.includes(dow)) slots.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  if (!slots.length) slots.push(new Date(start));

  const count = slots.length;
  const baseAmount = Math.ceil(target / count);

  return slots.map((date, idx) => ({
    due_date: date.toISOString().split('T')[0],
    amount_minor: idx < count - 1 ? baseAmount : target - baseAmount * (count - 1),
  }));
};

module.exports = { generateEmiSchedule };
