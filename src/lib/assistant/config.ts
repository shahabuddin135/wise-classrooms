/**
 * Which model provider answers in the course assistant.
 *
 * The classroom doesn't care who answers, so the provider is a setting rather
 * than a rewrite: set one API key and the assistant appears. Gemini and Groq
 * both have a free tier, which is why they're first in line; Claude is kept for
 * whoever already has a key for it.
 *
 * No SDK is imported here — the classroom layout only needs to know whether to
 * show the Ask button, and shouldn't pull a model client in to find out.
 */

export const ASSISTANT_PROVIDERS = ["google", "groq", "anthropic"] as const;
export type AssistantProvider = (typeof ASSISTANT_PROVIDERS)[number];

/** Each provider's default model: cheap, fast, and good at using tools. */
export const DEFAULT_MODEL: Record<AssistantProvider, string> = {
  google: "gemini-3.8-flash",
  groq: "openai/gpt-oss-120b",
  anthropic: "claude-opus-5",
};

export const PROVIDER_LABEL: Record<AssistantProvider, string> = {
  google: "Gemini",
  groq: "Groq",
  anthropic: "Claude",
};

/** Google publishes the key as GEMINI_API_KEY; the SDK reads the longer name. */
export function apiKeyFor(provider: AssistantProvider): string | undefined {
  if (provider === "google") return process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (provider === "groq") return process.env.GROQ_API_KEY;
  return process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN;
}

/**
 * The provider in use: the one named by ASSISTANT_PROVIDER when its key is
 * there, otherwise whichever key is set. `null` means the assistant is off,
 * which is a normal state — the Ask button simply isn't shown.
 */
export function assistantProvider(): AssistantProvider | null {
  const named = process.env.ASSISTANT_PROVIDER?.trim().toLowerCase();
  if (named) {
    const match = ASSISTANT_PROVIDERS.find((p) => p === named);
    if (match && apiKeyFor(match)) return match;
    return null;
  }
  return ASSISTANT_PROVIDERS.find((p) => apiKeyFor(p)) ?? null;
}

export function assistantModelId(provider: AssistantProvider): string {
  return process.env.ASSISTANT_MODEL?.trim() || DEFAULT_MODEL[provider];
}

export const assistantConfigured = (): boolean => assistantProvider() !== null;
