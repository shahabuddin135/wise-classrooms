import { describe, expect, it } from "vitest";
import { friendlyError } from "./errors";

/**
 * The shapes below are the ones the provider actually sent during live
 * testing, trimmed. The daily-limit case was showing people "Something went
 * wrong", because the 429 was inside the SDK's retry wrapper.
 */

const retryWrapped = (lastError: object) => ({ name: "AI_RetryError", message: "Failed after 3 attempts.", lastError });

describe("friendlyError", () => {
  it("names a used-up daily allowance, even inside the retry wrapper", () => {
    const err = retryWrapped({
      statusCode: 429,
      message: "Rate limit reached for model on tokens per day (TPD): Limit 200000, Used 198806, Requested 2359.",
      responseBody: '{"error":{"code":"rate_limit_exceeded"}}',
    });
    expect(friendlyError(err)).toMatch(/used up today's allowance/);
  });

  it("tells a per-minute limit apart from the daily one", () => {
    expect(friendlyError(retryWrapped({ statusCode: 429, message: "Rate limit reached on tokens per minute (TPM)" }))).toMatch(/busy right now/);
  });

  it("explains a connection timeout", () => {
    const err = retryWrapped({ message: "Cannot connect to API: Connect Timeout Error" });
    expect(friendlyError(err)).toMatch(/Couldn't reach the assistant/);
  });

  it("explains a provider rejecting a malformed tool call", () => {
    const err = { message: "Tool call validation failed: parameters for tool list_lessons did not match schema" };
    expect(friendlyError(err)).toMatch(/tripped over a lookup/);
  });

  it("keeps the configuration messages for teachers", () => {
    expect(friendlyError({ statusCode: 401 })).toMatch(/isn't configured correctly/);
    expect(friendlyError({ statusCode: 404 })).toMatch(/isn't available/);
  });

  it("falls back to a plain message for anything else", () => {
    expect(friendlyError(new Error("boom"))).toBe("Something went wrong while answering. Try again.");
    expect(friendlyError(undefined)).toBe("Something went wrong while answering. Try again.");
  });
});
