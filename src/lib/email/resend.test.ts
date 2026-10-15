import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { emailConfigured, sendEmails } from "./resend";

/**
 * The sender against a stand-in for Resend.
 *
 * A real HTTP server rather than a mocked `fetch`, because what this file gets
 * wrong is the shape of the request: the endpoint, the auth header, the batch
 * body. A mock that agrees with the code proves nothing about any of that.
 */

type Recorded = { url: string; auth: string | undefined; body: unknown };

let server: Server;
let received: Recorded[] = [];
/** What the stand-in should answer with next: a status and a body. */
let reply: { status: number; body: unknown } = { status: 200, body: null };

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      received.push({ url: req.url ?? "", auth: req.headers.authorization, body: JSON.parse(raw || "null") });
      const count = Array.isArray(JSON.parse(raw || "null")) ? JSON.parse(raw).length : 1;
      const body = reply.body ?? { data: Array.from({ length: count }, (_, i) => ({ id: `id-${i}` })) };
      res.writeHead(reply.status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  process.env.RESEND_BASE_URL = `http://127.0.0.1:${port}`;
  process.env.RESEND_API_KEY = "re_test_key";
  process.env.EMAIL_FROM = "Wise Classrooms <notifications@example.com>";
});

afterEach(() => {
  received = [];
  reply = { status: 200, body: null };
});

afterAll(() => new Promise<void>((done) => server.close(() => done())));

/** The first message of the nth request the stand-in received. */
function sent(request = 0, index = 0): Record<string, unknown> {
  const body = received[request]?.body as Record<string, unknown>[] | undefined;
  const one = body?.[index];
  if (!one) throw new Error(`no message ${index} in request ${request}`);
  return one;
}

const message = (to: string) => ({
  to,
  subject: "New assignment: Week 3",
  html: "<p>hi</p>",
  text: "hi",
  unsubscribeUrl: "https://example.com/e/unsubscribe?t=abc",
});

describe("sending", () => {
  it("knows whether it is switched on", () => {
    expect(emailConfigured()).toBe(true);
    const key = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    expect(emailConfigured()).toBe(false);
    process.env.RESEND_API_KEY = key;
  });

  it("does nothing at all with no messages", async () => {
    const result = await sendEmails([]);
    expect(result).toEqual({ ok: true, ids: [] });
    expect(received).toHaveLength(0);
  });

  it("refuses without a key instead of calling out", async () => {
    const key = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    const result = await sendEmails([message("a@example.com")]);
    expect(result.ok).toBe(false);
    expect(received).toHaveLength(0);
    process.env.RESEND_API_KEY = key;
  });

  it("sends a whole classroom in one request", async () => {
    const people = Array.from({ length: 30 }, (_, i) => message(`s${i}@example.com`));
    const result = await sendEmails(people);

    expect(result).toEqual({ ok: true, ids: expect.any(Array) });
    expect(received).toHaveLength(1);
    expect(received[0]?.url).toBe("/emails/batch");
    expect(received[0]?.auth).toBe("Bearer re_test_key");

    expect(received[0]?.body).toHaveLength(30);
    expect(sent().from).toBe("Wise Classrooms <notifications@example.com>");
    expect(sent().to).toEqual(["s0@example.com"]);
    expect(sent().subject).toBe("New assignment: Week 3");
    expect(sent().html).toBe("<p>hi</p>");
    expect(sent().text).toBe("hi");
  });

  it("splits at the hundred Resend allows", async () => {
    const people = Array.from({ length: 230 }, (_, i) => message(`s${i}@example.com`));
    const result = await sendEmails(people);
    expect(result.ok).toBe(true);
    expect(received.map((r) => (r.body as unknown[]).length)).toEqual([100, 100, 30]);
    if (result.ok) expect(result.ids).toHaveLength(230);
  });

  it("asks mail clients to offer one-click unsubscribe", async () => {
    await sendEmails([message("a@example.com")]);
    expect(sent().headers).toEqual({
      "List-Unsubscribe": "<https://example.com/e/unsubscribe?t=abc>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("drops the header and retries rather than lose the email", async () => {
    reply = { status: 422, body: { message: "headers not supported" } };
    const first = await sendEmails([message("a@example.com")]);
    // Both attempts happened; the second one carried no headers.
    expect(received).toHaveLength(2);
    expect(sent(0).headers).toBeDefined();
    expect(sent(1).headers).toBeUndefined();
    // The stand-in kept refusing, so it reports the failure honestly.
    expect(first.ok).toBe(false);
  });

  it("reports a refusal instead of pretending it sent", async () => {
    reply = { status: 403, body: { message: "domain is not verified" } };
    const result = await sendEmails([message("a@example.com")]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("403");
      expect(result.error).toContain("not verified");
    }
  });

  it("survives the provider being unreachable", async () => {
    const base = process.env.RESEND_BASE_URL;
    process.env.RESEND_BASE_URL = "http://127.0.0.1:1";
    const result = await sendEmails([message("a@example.com")]);
    expect(result.ok).toBe(false);
    process.env.RESEND_BASE_URL = base;
  });

  it("returns one id per message, in order", async () => {
    reply = { status: 200, body: { data: [{ id: "aaa" }, { id: "bbb" }] } };
    const result = await sendEmails([message("a@example.com"), message("b@example.com")]);
    expect(result).toEqual({ ok: true, ids: ["aaa", "bbb"] });
  });

  it("copes with a provider that answers with nothing useful", async () => {
    reply = { status: 200, body: {} };
    const result = await sendEmails([message("a@example.com")]);
    expect(result).toEqual({ ok: true, ids: [null] });
  });
});
