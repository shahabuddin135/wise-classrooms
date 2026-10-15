import "server-only";
import { createHmac, hkdfSync, randomUUID, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A proposal, signed so it can travel through the browser unchanged.
 *
 * The agent never writes. When it proposes a change, the server works out
 * exactly what will happen, puts that into a payload, and signs it. The card in
 * the chat carries the signed token; Approve sends it back; the server checks
 * the signature and runs the payload's input, not anything the browser says.
 * So what the teacher read on the card is what runs, byte for byte.
 *
 * Why not a table: a table of pending proposals would need a migration before
 * anything could be tested, and would hold state nobody needs once a card is
 * decided. A signed token holds it for free. What a token cannot do alone is be
 * spent once, so that part uses the database's atomic rate-limit upsert
 * (check_rate_limit, max 1), called so that any error REFUSES the approval.
 * The general limiter fails open; this one must not.
 */

export const PROPOSAL_TTL_MS = 15 * 60_000;
const ONCE_WINDOW_SECONDS = 86_400; // outlives the TTL, so a live token can never be replayed
const MAX_TOKEN_CHARS = 24_000;

export type Notifies = "none" | "in_app" | "in_app_and_email";

export type ProposalTarget = { kind: string; id: string | null; title: string };

export type ProposalPayload = {
  v: 1;
  /** The single-use id. */
  id: string;
  portal_id: string;
  slug: string;
  user_id: string;
  tool: string;
  op: string;
  /** Already parsed and normalised; exactly what the server action receives. */
  input: Record<string, unknown>;
  title: string;
  summary: string[];
  warnings: string[];
  notifies: Notifies;
  targets: ProposalTarget[];
  issued_at: number;
  expires_at: number;
};

export type ProposalDraft = Omit<ProposalPayload, "v" | "id" | "issued_at" | "expires_at">;

/**
 * The signing key. AGENT_ACTIONS_SECRET when it is set; otherwise derived from
 * the Supabase secret key with HKDF and a label of its own, so no new setup is
 * needed and the derived key is useless for anything else.
 */
function signingKey(): Buffer {
  const explicit = process.env.AGENT_ACTIONS_SECRET?.trim();
  const base = explicit || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("There is no server key to sign agent proposals with.");
  return Buffer.from(hkdfSync("sha256", base, "wise-portals", "wise-portals/agent-actions/v1", 32));
}

const mac = (body: string) => createHmac("sha256", signingKey()).update(body).digest();

export function newProposal(draft: ProposalDraft, now = Date.now()): ProposalPayload {
  return { v: 1, id: randomUUID(), ...draft, issued_at: now, expires_at: now + PROPOSAL_TTL_MS };
}

export function signProposal(payload: ProposalPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}

export type VerifyResult =
  | { ok: true; payload: ProposalPayload }
  | { ok: false; reason: "malformed" | "signature" | "expired" };

export function verifyProposal(token: unknown, now = Date.now()): VerifyResult {
  if (typeof token !== "string" || token.length > MAX_TOKEN_CHARS) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "malformed" };
  const [body, sig] = parts as [string, string];

  // Signature first, in constant time, before a byte of the payload is trusted.
  const expected = mac(body);
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "signature" };

  let payload: ProposalPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ProposalPayload;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (
    !payload ||
    payload.v !== 1 ||
    typeof payload.id !== "string" ||
    typeof payload.portal_id !== "string" ||
    typeof payload.user_id !== "string" ||
    typeof payload.tool !== "string" ||
    typeof payload.expires_at !== "number" ||
    !payload.input ||
    typeof payload.input !== "object"
  ) {
    return { ok: false, reason: "malformed" };
  }
  if (now > payload.expires_at) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}

/** true the first time a bucket is seen within the window, false after. Throws on any error. */
export type OnceCheck = (bucket: string) => Promise<boolean>;

const checkOnce: OnceCheck = async (bucket) => {
  const { data, error } = await createAdminClient().rpc("check_rate_limit", {
    p_bucket: bucket,
    p_max: 1,
    p_window_seconds: ONCE_WINDOW_SECONDS,
  });
  if (error || typeof data !== "boolean") throw new Error("The single-use check did not answer.");
  return data;
};

/**
 * Spend a proposal's id. "first" exactly once; "used" after. Any failure to
 * find out throws, and the caller refuses: when in doubt, nothing runs.
 */
export async function consumeProposal(id: string, check: OnceCheck = checkOnce): Promise<"first" | "used"> {
  return (await check(`agent-action:${id}`)) ? "first" : "used";
}
