const wholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safeAmount - Math.round(safeAmount)) > 0.001;
  return hasDecimals ? decimalFormatter.format(safeAmount) : wholeFormatter.format(safeAmount);
}

export function formatSignedINR(amount: number, type: 'CREDIT' | 'DEBIT'): string {
  const prefix = type === 'CREDIT' ? '+' : '-';
  return `${prefix}${formatINR(Math.abs(amount))}`;
}
