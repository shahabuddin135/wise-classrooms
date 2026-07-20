import { z } from "zod";
import { email, password, displayName, username } from "./common";

export const signupSchema = z.object({
  email,
  password,
  display_name: displayName,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const resetRequestSchema = z.object({ email });
export type ResetRequestInput = z.infer<typeof resetRequestSchema>;

/** A single email address (used by resend-verification). */
export const resendEmailSchema = email;

export const resetConfirmSchema = z.object({
  password,
});
export type ResetConfirmInput = z.infer<typeof resetConfirmSchema>;

export const reauthSchema = z.object({
  password: z.string().min(1, "Enter your password."),
});
export type ReauthInput = z.infer<typeof reauthSchema>;

export const updateProfileSchema = z
  .object({
    display_name: displayName.optional(),
    username: username.optional(),
  })
  .refine((v) => v.display_name !== undefined || v.username !== undefined, {
    message: "Nothing to update.",
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
