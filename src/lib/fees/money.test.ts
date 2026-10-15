import { describe, expect, it } from "vitest";
import { formatMoney, minorDigits, parseAmount, toInputString } from "./money";

describe("parseAmount", () => {
  it("reads what people type", () => {
    expect(parseAmount("5000", "PKR")).toBe(500000);
    expect(parseAmount("5,000", "PKR")).toBe(500000);
    expect(parseAmount(" Rs 5,000 ", "PKR")).toBe(500000);
    expect(parseAmount("5000.5", "PKR")).toBe(500050);
    expect(parseAmount("49.99", "USD")).toBe(4999);
    expect(parseAmount("$49.99", "USD")).toBe(4999);
    expect(parseAmount("1500", "JPY")).toBe(1500);
  });

  it("refuses what isn't an amount", () => {
    expect(parseAmount("", "PKR")).toBeNull();
    expect(parseAmount("-50", "PKR")).toBeNull();
    expect(parseAmount("five thousand", "PKR")).toBeNull();
    expect(parseAmount("5.123", "PKR")).toBeNull();
    expect(parseAmount("10.5", "JPY")).toBeNull();
    expect(parseAmount("9999999999999", "PKR")).toBeNull();
  });
});

describe("formatMoney", () => {
  // "Rs" and a code are followed by a no-break space, so the amount never wraps apart.
  const nb = " ";

  it("shows rupees the way a family in Pakistan reads them", () => {
    expect(formatMoney(500000, "PKR")).toBe(`Rs${nb}5,000`);
    expect(formatMoney(500050, "PKR")).toBe(`Rs${nb}5,000.50`);
    expect(formatMoney(12345600, "PKR")).toBe(`Rs${nb}123,456`);
  });

  it("formats other currencies plainly", () => {
    expect(formatMoney(4999, "USD")).toBe("$49.99");
    expect(formatMoney(1500, "JPY")).toBe("¥1,500");
    expect(formatMoney(12000, "AED")).toBe(`AED${nb}120`);
  });

  it("gives the same text every time, whatever the machine", () => {
    expect(formatMoney(0, "PKR")).toBe(`Rs${nb}0`);
    expect(formatMoney(5, "USD")).toBe("$0.05");
  });
});

describe("minor units", () => {
  it("knows how many digits a currency has", () => {
    expect(minorDigits("PKR")).toBe(2);
    expect(minorDigits("JPY")).toBe(0);
  });

  it("round-trips through an input box", () => {
    expect(toInputString(500000, "PKR")).toBe("5000");
    expect(toInputString(500050, "PKR")).toBe("5000.50");
    expect(parseAmount(toInputString(123456, "PKR"), "PKR")).toBe(123456);
    expect(toInputString(1500, "JPY")).toBe("1500");
  });
});
