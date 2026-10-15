import { describe, expect, it } from "vitest";
import { feeReminderText, receiptText, shortDate, whatsappLink } from "./whatsapp";

describe("whatsappLink", () => {
  it("opens WhatsApp with the text and no number", () => {
    const link = whatsappLink("Hello & salaam\nLine two");
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1]!)).toBe("Hello & salaam\nLine two");
    expect(link).not.toMatch(/wa\.me\/\d/);
  });
});

describe("feeReminderText", () => {
  const base = {
    studentName: "Ayesha",
    label: "October 2026",
    amount: "Rs 5,000",
    dueOn: "2026-10-10",
    overdue: false,
    classroom: "Build a Real AI Agent",
    teacherName: "Sir Shahab",
    instructions: "Easypaisa 0300 0000000",
  };

  it("says what is due, when, and how to pay", () => {
    const text = feeReminderText(base);
    expect(text).toContain("Ayesha's fee for October 2026 (Rs 5,000) is due on 10 Oct.");
    expect(text).toContain("How to pay: Easypaisa 0300 0000000");
    expect(text).toContain("Sir Shahab, Build a Real AI Agent");
  });

  it("speaks in the past once it's overdue, and skips missing parts", () => {
    const text = feeReminderText({ ...base, overdue: true, instructions: null, teacherName: null });
    expect(text).toContain("was due on 10 Oct");
    expect(text).not.toContain("How to pay");
    expect(text.endsWith("Thank you. Build a Real AI Agent")).toBe(true);
  });

  it("uses no em dashes (the owner's style)", () => {
    expect(feeReminderText(base)).not.toContain("—");
  });
});

describe("receipts and dates", () => {
  it("formats dates without the runtime's locale", () => {
    expect(shortDate("2026-01-05")).toBe("5 Jan");
    expect(shortDate("not a date")).toBe("not a date");
  });

  it("writes a receipt a parent can keep", () => {
    expect(
      receiptText({ receipt: "R-0003", classroom: "Maths", studentName: "Bilal", label: "October 2026", amount: "Rs 2,500", paidOn: "2026-10-08" })
    ).toBe("Receipt R-0003 from Maths\nRs 2,500 received from Bilal for October 2026, paid on 8 Oct.\nThank you.");
  });
});
