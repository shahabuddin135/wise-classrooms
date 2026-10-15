import { describe, expect, it } from "vitest";
import { EMAILABLE, escapeHtml, isEmailable, renderNotificationEmail } from "./template";

const base = {
  portalName: "Voyagers Academy",
  url: "https://classrooms.example.com/p/voyagers/a/abc",
  unsubscribeUrl: "https://classrooms.example.com/e/unsubscribe?t=deadbeef&k=new_assignment",
  recipientName: "Ali Raza",
};

describe("which notifications become email", () => {
  it("emails the things that are useless if you find out late", () => {
    for (const type of ["new_assignment", "class_cancelled", "changes_requested", "new_announcement"] as const) {
      expect(isEmailable(type), type).toBe(true);
    }
  });

  it("leaves the noisy ones in the bell", () => {
    for (const type of ["xp_awarded", "badge_unlocked", "level_gained", "poked", "class_reminder", "class_started"] as const) {
      expect(isEmailable(type), type).toBe(false);
    }
  });

  it("every emailable type has a sentence of its own, not a fallback", () => {
    for (const type of EMAILABLE) {
      const { text } = renderNotificationEmail({ ...base, type, title: "Something" });
      expect(text, type).not.toContain(`in ${base.portalName}.`);
    }
  });
});

describe("the email itself", () => {
  const mail = renderNotificationEmail({ ...base, type: "new_assignment", title: "Week 3: your first web page" });

  it("says what it is in the subject", () => {
    expect(mail.subject).toBe("New assignment: Week 3: your first web page");
    expect(mail.subject.length).toBeLessThanOrEqual(120);
  });

  it("greets the person by their first name only", () => {
    expect(mail.html).toContain("Hello Ali,");
    expect(mail.html).not.toContain("Raza");
  });

  it("greets without a name when there isn't one", () => {
    const anon = renderNotificationEmail({ ...base, recipientName: null, type: "new_assignment", title: "T" });
    expect(anon.html).toContain("Hello,");
  });

  it("carries a link to the thing and a copyable fallback", () => {
    expect(mail.html).toContain(`href="${base.url}"`);
    expect(mail.html.match(new RegExp(base.url.replace(/[/.?]/g, "\\$&"), "g"))?.length).toBeGreaterThanOrEqual(2);
    expect(mail.text).toContain(base.url);
  });

  it("always offers a way out", () => {
    // In the HTML the `&` between the parameters is escaped, as it must be.
    expect(mail.html).toContain(base.unsubscribeUrl.replace(/&/g, "&amp;"));
    expect(mail.text).toContain(base.unsubscribeUrl);
  });

  it("works on a phone and on a desktop", () => {
    expect(mail.html).toContain("@media only screen and (max-width: 600px)");
    expect(mail.html).toContain('name="viewport"');
    expect(mail.html).toContain('width="560"');
    // Tables and inline styles, because email clients have no flexbox or grid.
    expect(mail.html).not.toMatch(/display:\s*(flex|grid)/);
  });

  it("has a plain text part for clients that refuse HTML", () => {
    expect(mail.text).not.toContain("<");
    expect(mail.text.split("\n")[0]).toBe("New assignment: Week 3: your first web page");
  });

  it("uses no emojis", () => {
    expect(mail.html).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(mail.text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe("a title is something a teacher typed", () => {
  it("escapes it instead of rendering it", () => {
    const evil = renderNotificationEmail({
      ...base,
      type: "new_announcement",
      title: `<img src=x onerror="alert(1)"> & "quoted" 'single'`,
    });
    // The words survive as text, which is fine and correct. What must not
    // survive is a tag or an attribute a client would act on: no unescaped
    // angle bracket, and no quote that could close an attribute we opened.
    expect(evil.html).not.toContain("<img");
    expect(evil.html).not.toContain('onerror="');
    expect(evil.html).toContain("&lt;img");
    expect(evil.html).toContain("&amp;");
    expect(evil.html).toContain("&quot;");
  });

  it("escapes the classroom name and the links too", () => {
    const evil = renderNotificationEmail({
      ...base,
      portalName: `Class <script>alert(1)</script>`,
      url: `https://x.example/"><script>alert(1)</script>`,
      type: "new_announcement",
      title: "Hi",
    });
    expect(evil.html).not.toContain("<script");
  });

  it("caps a very long title so the subject line stays sane", () => {
    const long = renderNotificationEmail({ ...base, type: "new_assignment", title: "x".repeat(400) });
    expect(long.subject.length).toBeLessThanOrEqual(120);
    expect(long.html).not.toContain("x".repeat(200));
  });

  it("falls back to the kind's own name when there is no title", () => {
    const untitled = renderNotificationEmail({ ...base, type: "class_cancelled", title: null });
    expect(untitled.subject).toContain("Class cancelled");
  });

  it("escapeHtml handles every character that matters", () => {
    expect(escapeHtml(`<>&"'`)).toBe("&lt;&gt;&amp;&quot;&#39;");
  });
});
