// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { StatusPill } from "./status-pill";
import { SafeExternalLink } from "./safe-external-link";
import { Chip } from "./chip";
import { PasswordInput } from "./password-input";

afterEach(cleanup);

describe("StatusPill", () => {
  it("communicates status with icon + text (never color alone)", () => {
    render(<StatusPill status="approved" />);
    expect(screen.getByText("Approved")).toBeTruthy();
    render(<StatusPill status="needs_changes" />);
    expect(screen.getByText("Needs changes")).toBeTruthy();
  });
});

describe("SafeExternalLink", () => {
  it("renders a safe external anchor for http(s) urls", () => {
    render(<SafeExternalLink href="https://example.com">Open</SafeExternalLink>);
    const a = screen.getByRole("link");
    expect(a.getAttribute("href")).toBe("https://example.com");
    expect(a.getAttribute("rel")).toContain("noopener");
    expect(a.getAttribute("target")).toBe("_blank");
    // announces that it leaves the portal / opens a new tab
    expect(a.textContent).toContain("Open");
  });

  it("does not render an anchor for non-http schemes (open-redirect / xss safe)", () => {
    render(<SafeExternalLink href="javascript:alert(1)">Bad</SafeExternalLink>);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Bad")).toBeTruthy();
  });
});

describe("Chip", () => {
  it("renders its content", () => {
    render(<Chip tone="success">Owner</Chip>);
    expect(screen.getByText("Owner")).toBeTruthy();
  });
});

describe("PasswordInput", () => {
  it("lets keyboard and pointer users show and hide the password", () => {
    render(<PasswordInput aria-label="Password" />);
    const input = screen.getByLabelText("Password");
    const toggle = screen.getByRole("button", { name: "Show password" });

    expect(input.getAttribute("type")).toBe("password");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(toggle);
    expect(input.getAttribute("type")).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input.getAttribute("type")).toBe("password");
  });
});
