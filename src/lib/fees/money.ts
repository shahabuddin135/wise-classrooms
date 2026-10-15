/**
 * Money as integer minor units (paisa, cents) beside an ISO currency code,
 * exactly as migration 0031 stores it. Nothing here turns money into a float
 * for storage; floats only appear on the way to the screen.
 *
 * Pure and dependency-free, so the browser, the server and the tests share it.
 */

/** The currencies offered when setting a fee; the database accepts any ISO code. */
export const CURRENCIES = ["PKR", "USD", "GBP", "EUR", "AED", "SAR", "INR", "BDT"] as const;

/** Upper bound the database enforces (check constraints in 0031). */
export const MAX_MINOR = 100_000_000_000;

/**
 * Symbols, written out rather than taken from Intl: the server's and the
 * browser's ICU data can disagree ("Rs" in one, "PKR" in another), and a
 * component that renders money on both would then fail to hydrate. Letters
 * are followed by a no-break space so "Rs 5,000" never wraps apart.
 */
const SYMBOL: Record<string, string> = {
  PKR: "Rs ",
  USD: "$",
  GBP: "£",
  EUR: "€",
  INR: "₹",
  BDT: "৳",
  JPY: "¥",
};

function group(whole: number): string {
  return String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** How many minor-unit digits a currency has: 2 for PKR and USD, 0 for JPY. */
export function minorDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * A typed amount ("5,000", "5000.50", "Rs 5,000") as minor units, or null when
 * it isn't a sensible amount: empty, negative, too many decimals, too large.
 */
export function parseAmount(input: string, currency: string): number | null {
  const cleaned = input.replace(/[\s,]/g, "").replace(/^(rs\.?|pkr|[$£€¥]|[a-z]{3})/i, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const digits = minorDigits(currency);
  const [whole, frac = ""] = cleaned.split(".");
  if (frac.length > digits) return null;
  const minor = Number(whole) * 10 ** digits + Number((frac + "0".repeat(digits)).slice(0, digits) || "0");
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) return null;
  return minor;
}

/** Minor units as a plain number string for an input box: 500000 PKR -> "5000". */
export function toInputString(minor: number, currency: string): string {
  const digits = minorDigits(currency);
  if (digits === 0) return String(minor);
  const whole = Math.floor(minor / 10 ** digits);
  const frac = minor % 10 ** digits;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(digits, "0")}`;
}

/**
 * For people: "Rs 5,000", "Rs 5,000.50", "$49.99", "AED 120". Whole amounts
 * drop the decimals. Deterministic, so server and browser render the same text.
 */
export function formatMoney(minor: number, currency: string): string {
  const digits = minorDigits(currency);
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(minor));
  const unit = 10 ** digits;
  const whole = Math.floor(abs / unit);
  const frac = abs % unit;
  const number = frac === 0 || digits === 0 ? group(whole) : `${group(whole)}.${String(frac).padStart(digits, "0")}`;
  return `${sign}${SYMBOL[currency] ?? `${currency} `}${number}`;
}
