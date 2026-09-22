// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  targets: vi.fn(),
  submit: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/lib/actions/submissions", () => ({
  requestUploadTargetsAction: mocks.targets,
  submitAssignmentAction: mocks.submit,
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: () => ({ uploadToSignedUrl: mocks.upload }) } }),
}));

import { SubmitForm, type KeptFile } from "./submit-form";

const A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const png = (name: string, size = 2048) => new File([new Uint8Array(size)], name, { type: "image/png" });
const earlier: KeptFile[] = [
  { id: "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1", original_name: "Screenshot 1.png", size_bytes: 20480 },
];

function renderForm(previousFiles: KeptFile[] = [], maxFiles = 3) {
  return render(
    <SubmitForm
      assignmentId={A}
      types={["text", "file"]}
      hasSubmission={previousFiles.length > 0}
      allowedExts={["png", "jpg", "jpeg", "pdf"]}
      maxFiles={maxFiles}
      maxBytes={26214400}
      previousFiles={previousFiles}
    />
  );
}
/**
 * Pick files the way a browser hands them over: the FileList is live, and
 * clearing the input (so the same file can be picked again) empties it. A form
 * that clears before copying ends up with no files at all.
 */
function pick(...files: File[]) {
  const input = document.getElementById("files") as HTMLInputElement;
  const live = [...files];
  Object.defineProperty(input, "files", { configurable: true, get: () => live });
  Object.defineProperty(input, "value", {
    configurable: true,
    get: () => (live.length ? "C:\\fakepath\\file" : ""),
    set: (v: string) => {
      if (v === "") live.length = 0;
    },
  });
  fireEvent.change(input);
}
const submit = () => fireEvent.submit(document.querySelector("form")!);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SubmitForm with several screenshots", () => {
  it("sends every picked screenshot in one version", async () => {
    mocks.targets.mockResolvedValue({
      ok: true,
      data: { uploads: [1, 2, 3].map((n) => ({ storage_path: `p/${n}.png`, token: `t${n}`, signed_url: "" })) },
    });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.submit.mockResolvedValue({ ok: true, data: undefined });
    renderForm();

    pick(png("a.png"), png("b.png", 3000), png("c.png", 4000));
    expect(screen.getByText("3 of 3 files", { exact: false })).toBeTruthy();
    submit();

    await waitFor(() => expect(mocks.submit).toHaveBeenCalled());
    expect(mocks.upload).toHaveBeenCalledTimes(3);
    const input = mocks.submit.mock.calls[0]![0];
    expect(input.files.map((f: { original_name: string }) => f.original_name)).toEqual(["a.png", "b.png", "c.png"]);
    expect(input.keep_file_ids).toBeUndefined();
  });

  it("a new version keeps the last version's files and adds to them", async () => {
    mocks.targets.mockResolvedValue({ ok: true, data: { uploads: [{ storage_path: "p/new.png", token: "t", signed_url: "" }] } });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.submit.mockResolvedValue({ ok: true, data: undefined });
    renderForm(earlier);

    expect(screen.getByText("Screenshot 1.png")).toBeTruthy();
    expect(screen.getByText(/From your last version/)).toBeTruthy();
    pick(png("Screenshot 2.png"));
    submit();

    await waitFor(() => expect(mocks.submit).toHaveBeenCalled());
    const input = mocks.submit.mock.calls[0]![0];
    expect(input.keep_file_ids).toEqual([earlier[0]!.id]);
    expect(input.files).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Change or add files" })).toBeTruthy();
  });

  it("removing a kept file leaves it out of the new version", async () => {
    mocks.submit.mockResolvedValue({ ok: true, data: undefined });
    renderForm(earlier);
    fireEvent.click(screen.getByRole("button", { name: "Remove Screenshot 1.png" }));
    fireEvent.change(screen.getByLabelText("Your response"), { target: { value: "Text only now" } });
    submit();

    await waitFor(() => expect(mocks.submit).toHaveBeenCalled());
    expect(mocks.submit.mock.calls[0]![0].keep_file_ids).toBeUndefined();
    expect(mocks.targets).not.toHaveBeenCalled();
  });

  it("picking more than fit keeps what fits and names the rest", () => {
    renderForm(earlier);
    pick(png("b.png"), png("c.png", 3000), png("d.png", 4000));

    expect(screen.getByText("b.png")).toBeTruthy();
    expect(screen.getByText("c.png")).toBeTruthy();
    expect(screen.queryByText("d.png")).toBeNull();
    expect(screen.getByText(/“d\.png” was left out/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Attach more files" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("lets a phone offer its photo gallery for image kinds", () => {
    renderForm();
    expect(document.getElementById("files")!.getAttribute("accept")).toBe("image/png,.png,image/jpeg,.jpg,.jpeg,.pdf");
    expect(document.getElementById("files")!.hasAttribute("multiple")).toBe(true);
  });

  it("after submitting, the student can send another version", async () => {
    mocks.submit.mockResolvedValue({ ok: true, data: undefined });
    renderForm();
    fireEvent.change(screen.getByLabelText("Your response"), { target: { value: "Done" } });
    submit();
    await waitFor(() => expect(screen.getByText("Submitted")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Change or add files" }));
    expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
  });
});
