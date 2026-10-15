import "server-only";
import type { LanguageModel, streamText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createAnthropic } from "@ai-sdk/anthropic";
import { apiKeyFor, assistantModelId, type AssistantProvider } from "./config";

/**
 * The model the assistant answers with, built from whichever provider is
 * configured. Everything above this file is provider-agnostic: the prompt,
 * the tools and the streaming are the same whoever answers.
 *
 * ASSISTANT_BASE_URL exists so the request can be pointed at a stand-in API
 * during testing without a real key being spent.
 */

const baseURL = process.env.ASSISTANT_BASE_URL?.trim() || undefined;

export function assistantModel(provider: AssistantProvider): LanguageModel {
  const apiKey = apiKeyFor(provider);
  const id = assistantModelId(provider);
  if (provider === "google") return createGoogleGenerativeAI({ apiKey, baseURL })(id);
  if (provider === "groq") return createGroq({ apiKey, baseURL })(id);
  return createAnthropic({ apiKey, baseURL })(id);
}

type ProviderOptions = NonNullable<Parameters<typeof streamText>[0]["providerOptions"]>;

/**
 * Per-provider knobs that don't belong in the shared call.
 *
 * Gemini bills thinking tokens as output, so the budget is capped rather than
 * left to the model: classroom answers are lookups and explanations, not long
 * derivations. Claude gets the same prompt cached across turns, since the
 * system prompt and tool definitions are identical on every request.
 */
export function providerOptions(provider: AssistantProvider): ProviderOptions {
  if (provider === "google") {
    return { google: { thinkingConfig: { thinkingBudget: 2048, includeThoughts: false } } };
  }
  if (provider === "anthropic") {
    return { anthropic: { cacheControl: { type: "ephemeral" } } };
  }
  return {};
}
