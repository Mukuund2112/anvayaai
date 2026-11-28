const r2 = n => Math.round(n * 100) / 100;
// Single source of truth for pricing. Quantity is in the seller's declared selling units.
export function calcCommission({ qty, unitPrice, threshold, regularPct, bulkPct, gstPct = 0, delivery = 0 }) {
  const isBulk = qty >= threshold;
  const pct = isBulk ? bulkPct : regularPct;
  const subtotal = r2(qty * unitPrice);
  const commission = r2(subtotal * pct / 100);
  const tax = r2(commission * gstPct / 100); // GST applied on platform fee; configurable (default 0)
  const total = r2(subtotal + commission + tax + Number(delivery));
  return { isBulk, pct, subtotal, commission, tax, delivery: Number(delivery), total };
}
