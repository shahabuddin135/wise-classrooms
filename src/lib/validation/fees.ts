import { z } from "zod";
import { uuid } from "./common";

/**
 * Fees (contract FEE-01..08). Amounts arrive as minor units (integers): the
 * form parses what was typed with lib/fees/money, and the database checks the
 * bounds again.
 */

const minor = z.number().int().min(0).max(100_000_000_000);
const positiveMinor = z.number().int().min(1, "Enter an amount above zero.").max(100_000_000_000);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

export const feeMethodSchema = z.enum(["cash", "bank", "easypaisa", "jazzcash", "raast", "card", "other"]);

export const feePlanSchema = z.object({
  amount_minor: minor,
  currency: z.string().regex(/^[A-Z]{3}$/, "Pick a currency."),
  cycle: z.enum(["monthly", "once"]),
  due_day: z.number().int().min(1).max(28),
  starts_on: isoDate,
  instructions: optionalText(1000),
  active: z.boolean().default(true),
});
export type FeePlanInput = z.input<typeof feePlanSchema>;

export const studentFeeSchema = z.object({
  user_id: uuid,
  amount_minor: minor.nullable(),
  waived: z.boolean(),
  note: optionalText(300),
});

export const feePeriodSchema = z.string().regex(/^(\d{4}-(0[1-9]|1[0-2])|once)$/, "That isn't a fee period.");

export const recordPaymentSchema = z.object({
  due_id: uuid,
  amount_minor: positiveMinor,
  method: feeMethodSchema,
  reference: optionalText(120),
  paid_on: isoDate,
  note: optionalText(300),
});

export const claimPaymentSchema = z.object({
  due_id: uuid,
  amount_minor: positiveMinor,
  method: feeMethodSchema,
  reference: optionalText(120),
  paid_on: isoDate,
  proof_path: z.string().max(300).nullable().optional(),
});
export type ClaimPaymentInput = z.input<typeof claimPaymentSchema>;

export const decidePaymentSchema = z.object({
  payment_id: uuid,
  confirm: z.boolean(),
  reason: optionalText(300),
});

export const dueStatusSchema = z.object({
  due_id: uuid,
  status: z.enum(["open", "waived", "cancelled"]),
  note: optionalText(300),
});

export const voidPaymentSchema = z.object({
  payment_id: uuid,
  reason: z.string().trim().min(1, "Say why it's being voided.").max(300),
});

export const feeProofTargetSchema = z.object({
  due_id: uuid,
  name: z.string().min(1).max(200),
  size_bytes: z.number().int().min(1).max(5 * 1024 * 1024, "Screenshots can be up to 5 MB."),
});
