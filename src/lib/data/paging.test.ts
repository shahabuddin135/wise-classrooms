import { describe, it, expect } from "vitest";
import { pageRange, paged, parsePage } from "./paging";

describe("paging", () => {
  it("parses page numbers defensively", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["4", "9"])).toBe(4);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-2")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("99999999")).toBe(10_000);
  });

  it("computes inclusive row ranges", () => {
    expect(pageRange(1, 20)).toEqual([0, 19]);
    expect(pageRange(3, 20)).toEqual([40, 59]);
  });

  it("derives the page count, never less than one", () => {
    expect(paged([], 0, 1, 20).pageCount).toBe(1);
    expect(paged([], 41, 1, 20).pageCount).toBe(3);
    expect(paged([1, 2], null, 1, 20).total).toBe(2);
  });
});
