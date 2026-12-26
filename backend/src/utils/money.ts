/**
 * Converts a monetary amount in rupees to integer paise to prevent
 * IEEE-754 floating-point drift during balance arithmetic.
 */
export function toPaise(amount: number): number {
  return Math.round(amount * 100);
}

export function fromPaise(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

export function roundMoney(amount: number): number {
  return fromPaise(toPaise(amount));
}
