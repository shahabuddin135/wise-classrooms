// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  record: vi.fn(),
  claim: vi.fn(),
  proofTarget: vi.fn(),
  upload: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/lib/actions/fees", () => ({
  billPeriodAction: vi.fn(),
  decidePaymentAction: vi.fn(),
  feeProofUrlAction: vi.fn(),
  recordPaymentAction: mocks.record,
  setDueStatusAction: vi.fn(),
  setStudentFeeAction: vi.fn(),
  claimPaymentAction: mocks.claim,
  requestFeeProofUploadAction: mocks.proofTarget,
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: () => ({ uploadToSignedUrl: mocks.upload }) } }),
}));
vi.mock("@/components/ui/toast", () => ({ toast: mocks.toast }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { FeeBoardList } from "./fee-board";
import { PayDialog } from "./pay-dialog";
import type { FeeBoardRow } from "@/lib/data/fees";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ctx = {
  portalId: "p1",
  slug: "maths",
  classroom: "Maths",
  teacherName: "Sir Shahab",
  instructions: "Easypaisa 0300 0000000",
  currency: "PKR",
  today: "2026-10-15",
};

const due = (over: Partial<NonNullable<FeeBoardRow["due"]>> = {}) => ({
  id: "d1",
  userId: "u1",
  period: "2026-10",
  label: "October 2026",
  amountMinor: 500000,
  currency: "PKR",
  dueOn: "2026-10-10",
  status: "open" as const,
  note: null,
  ...over,
});

const row = (over: Partial<FeeBoardRow>): FeeBoardRow => ({
  userId: "u1",
  name: "Ayesha Khan",
  isGuest: false,
  due: due(),
  confirmedMinor: 0,
  pendingClaims: 0,
  state: "overdue",
  override: null,
  payments: [],
  ...over,
});

describe("FeeBoardList", () => {
  it("says each state in words", () => {
    render(
      <FeeBoardList
        ctx={ctx}
        rows={[
          row({ userId: "a", name: "Ayesha", state: "overdue" }),
          row({ userId: "b", name: "Bilal", state: "paid", confirmedMinor: 500000 }),
          row({ userId: "c", name: "Chand", state: "unbilled", due: null }),
          row({ userId: "d", name: "Dua", state: "waived", due: due({ status: "waived" }) }),
        ]}
      />
    );
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.getByText("Paid")).toBeTruthy();
    expect(screen.getByText("Not billed")).toBeTruthy();
    expect(screen.getByText("Waived")).toBeTruthy();
    expect(screen.getByText(/5 days late/)).toBeTruthy();
  });

  it("builds a WhatsApp reminder with the message and no number", () => {
    render(<FeeBoardList ctx={ctx} rows={[row({})]} />);
    const link = screen.getByRole("link", { name: /Remind about Ayesha Khan's fee on WhatsApp/ }) as HTMLAnchorElement;
    expect(link.href.startsWith("https://wa.me/?text=")).toBe(true);
    const text = decodeURIComponent(link.href.split("text=")[1]!);
    expect(text).toContain("Ayesha Khan's fee for October 2026");
    expect(text).toContain("was due on 10 Oct");
    expect(text).toContain("How to pay: Easypaisa 0300 0000000");
  });

  it("marks paid with what is left, prefilled", async () => {
    mocks.record.mockResolvedValue({ ok: true, data: { receipt: "R-0007" } });
    render(<FeeBoardList ctx={ctx} rows={[row({ state: "part", confirmedMinor: 200000 })]} />);
    fireEvent.click(screen.getByRole("button", { name: /Mark paid/ }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText(/Amount/) as HTMLInputElement).value).toBe("3000");
    fireEvent.submit(within(dialog).getByRole("button", { name: "Record payment" }).closest("form")!);
    await waitFor(() =>
      expect(mocks.record).toHaveBeenCalledWith("p1", expect.objectContaining({ due_id: "d1", amount_minor: 300000, method: "cash", paid_on: "2026-10-15" }))
    );
    expect(mocks.toast).toHaveBeenCalledWith("Recorded. Receipt R-0007", "success");
  });

  it("shows receipts as links", () => {
    render(
      <FeeBoardList
        ctx={ctx}
        rows={[
          row({
            state: "paid",
            confirmedMinor: 500000,
            payments: [
              { id: "pay1", dueId: "d1", userId: "u1", amountMinor: 500000, method: "cash", reference: null, paidOn: "2026-10-09", hasProof: false, status: "confirmed", source: "teacher", receiptNo: 3, note: null, createdAt: "" },
            ],
          }),
        ]}
      />
    );
    expect(screen.getByRole("link", { name: "R-0003" }).getAttribute("href")).toBe("/p/maths/fees/receipts/pay1");
    expect(screen.queryByRole("button", { name: /Mark paid/ })).toBeNull();
  });
});

describe("PayDialog", () => {
  const payDue = { id: "d1", label: "October 2026", amountMinor: 500000, confirmedMinor: 0, currency: "PKR" };

  it("prefills the amount and sends without a screenshot", async () => {
    mocks.claim.mockResolvedValue({ ok: true, data: undefined });
    render(
      <PayDialog portalId="p1" due={payDue} today="2026-10-09">
        <button type="button">{"I've paid"}</button>
      </PayDialog>
    );
    fireEvent.click(screen.getByRole("button", { name: "I've paid" }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText(/Amount you paid/) as HTMLInputElement).value).toBe("5000");
    fireEvent.submit(within(dialog).getByRole("button", { name: "Send to my teacher" }).closest("form")!);
    await waitFor(() =>
      expect(mocks.claim).toHaveBeenCalledWith("p1", expect.objectContaining({ due_id: "d1", amount_minor: 500000, method: "easypaisa", proof_path: null }))
    );
    expect(mocks.proofTarget).not.toHaveBeenCalled();
  });

  it("shows the refusal and keeps the dialog open", async () => {
    mocks.claim.mockResolvedValue({ ok: false, code: "CONFLICT", message: "Three payments are already waiting for your teacher to check. Wait for those first." });
    render(
      <PayDialog portalId="p1" due={payDue} today="2026-10-09">
        <button type="button">{"I've paid"}</button>
      </PayDialog>
    );
    fireEvent.click(screen.getByRole("button", { name: "I've paid" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.submit(within(dialog).getByRole("button", { name: "Send to my teacher" }).closest("form")!);
    expect((await within(dialog).findByRole("alert")).textContent).toMatch(/Three payments are already waiting/);
  });

  it("uploads a screenshot to the server-minted target first", async () => {
    mocks.proofTarget.mockResolvedValue({ ok: true, data: { storage_path: "p1/u1/fees/d1/x.png", token: "tok" } });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.claim.mockResolvedValue({ ok: true, data: undefined });
    const { container } = render(
      <PayDialog portalId="p1" due={payDue} today="2026-10-09">
        <button type="button">{"I've paid"}</button>
      </PayDialog>
    );
    fireEvent.click(screen.getByRole("button", { name: "I've paid" }));
    const dialog = await screen.findByRole("dialog");
    const input = (dialog.querySelector('input[type="file"]') ?? container.querySelector('input[type="file"]')) as HTMLInputElement;
    const file = new File(["png"], "shot.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await within(dialog).findByText("shot.png")).toBeTruthy();
    fireEvent.submit(within(dialog).getByRole("button", { name: "Send to my teacher" }).closest("form")!);
    await waitFor(() => expect(mocks.claim).toHaveBeenCalled());
    expect(mocks.proofTarget).toHaveBeenCalledWith("p1", { due_id: "d1", name: "shot.png", size_bytes: 3 });
    expect(mocks.upload).toHaveBeenCalledWith("p1/u1/fees/d1/x.png", "tok", file);
    expect(mocks.claim).toHaveBeenCalledWith("p1", expect.objectContaining({ proof_path: "p1/u1/fees/d1/x.png" }));
  });
});
