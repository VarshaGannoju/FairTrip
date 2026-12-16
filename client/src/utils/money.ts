export function formatPaise(paise: number, currency = 'INR'): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const formatted = `${rupees.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
  if (currency === 'INR') {
    return `${sign}₹${formatted}`;
  }
  return `${sign}${currency} ${formatted}`;
}

export function formatSignedPaise(paise: number, currency = 'INR'): string {
  if (paise > 0) {
    return `+${formatPaise(paise, currency)}`;
  }
  return formatPaise(paise, currency);
}

export function paiseToInputRupees(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rem = paise % 100;
  return rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, '0')}`;
}

/**
 * Parses a rupee string like "1234.50" into exact integer paise without floating-point drift.
 * Returns null if invalid or negative.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [wholePart = '0', fracPart = ''] = trimmed.split('.');
  const paddedFrac = fracPart.padEnd(2, '0');
  const paise = Number(wholePart) * 100 + Number(paddedFrac);
  if (!Number.isSafeInteger(paise)) return null;
  return paise;
}
