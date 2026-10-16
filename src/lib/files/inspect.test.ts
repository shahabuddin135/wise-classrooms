import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { inspectFile, readCentralDirectory } from "./inspect";
import { CODE_EXTS, effectiveExts, extOf, kindForExt, safeFileName } from "./kinds";
import { codeAsMarkdown } from "./preview";

// ---------------------------------------------------------------------------
// A minimal ZIP writer, so each hostile archive is built explicitly here.
// ---------------------------------------------------------------------------
type Part = {
  name: string;
  data?: string | Uint8Array;
  deflate?: boolean;
  flags?: number;
  /** Lie in the central directory about the unpacked size (zip-bomb shape). */
  declaredSize?: number;
};

function zip(parts: Part[], opts: { trailing?: Uint8Array } = {}): Uint8Array {
  const enc = new TextEncoder();
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const p of parts) {
    const raw = typeof p.data === "string" ? Buffer.from(enc.encode(p.data)) : Buffer.from(p.data ?? new Uint8Array());
    const body = p.deflate ? deflateRawSync(raw) : raw;
    const name = Buffer.from(enc.encode(p.name));
    const size = p.declaredSize ?? raw.length;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(p.flags ?? 0x800, 6);
    lh.writeUInt16LE(p.deflate ? 8 : 0, 8);
    lh.writeUInt32LE(body.length, 18);
    lh.writeUInt32LE(size, 22);
    lh.writeUInt16LE(name.length, 26);
    local.push(lh, name, body);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(p.flags ?? 0x800, 8);
    ch.writeUInt16LE(p.deflate ? 8 : 0, 10);
    ch.writeUInt32LE(body.length, 20);
    ch.writeUInt32LE(size, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(parts.length, 8);
  eocd.writeUInt16LE(parts.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...local, cd, eocd, Buffer.from(opts.trailing ?? new Uint8Array())]));
}

const CONTENT_TYPES = `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;

const docx = (extra: Part[] = [], contentTypes = CONTENT_TYPES) =>
  zip([
    { name: "[Content_Types].xml", data: contentTypes, deflate: true },
    { name: "_rels/.rels", data: "<Relationships/>", deflate: true },
    { name: "word/document.xml", data: "<w:document><w:body><w:p>Hello</w:p></w:body></w:document>", deflate: true },
    ...extra,
  ]);

const reason = (r: ReturnType<typeof inspectFile>) => (r.ok ? "ok" : r.reason);

describe("docx", () => {
  it("accepts a regular Word document", () => {
    expect(inspectFile("docx", docx())).toEqual({ ok: true, kind: "docx" });
  });

  it("refuses something that isn't a ZIP", () => {
    expect(reason(inspectFile("docx", new TextEncoder().encode("<html><script>alert(1)</script>")))).toMatch(/isn't a real/);
  });

  it("refuses a ZIP that isn't a Word document", () => {
    expect(reason(inspectFile("docx", zip([{ name: "a.txt", data: "hi" }])))).toMatch(/Word document/);
  });

  it("refuses a zip bomb by its declared sizes, without unpacking it", () => {
    const bomb = docx([{ name: "word/media/big.xml", data: "x".repeat(2000), deflate: true, declaredSize: 60 * 1024 * 1024 }]);
    expect(reason(inspectFile("docx", bomb))).toMatch(/too large once unpacked/);
    const ratio = docx([{ name: "word/media/r.xml", data: "x".repeat(4000), deflate: true, declaredSize: 5 * 1024 * 1024 }]);
    expect(reason(inspectFile("docx", ratio))).toMatch(/compressed suspiciously/);
  });

  it("refuses path traversal and absolute names", () => {
    expect(reason(inspectFile("docx", docx([{ name: "../../evil.sh", data: "x" }])))).toMatch(/unsafe file path/);
    expect(reason(inspectFile("docx", docx([{ name: "/etc/passwd", data: "x" }])))).toMatch(/unsafe file path/);
    expect(reason(inspectFile("docx", docx([{ name: "word\\..\\evil", data: "x" }])))).toMatch(/unsafe file path/);
  });

  it("refuses macros, including a .docm renamed to .docx", () => {
    expect(reason(inspectFile("docx", docx([{ name: "word/vbaProject.bin", data: "x" }])))).toMatch(/macros/);
    const docm = CONTENT_TYPES.replace(
      "wordprocessingml.document.main+xml",
      "ms-word.document.macroEnabled.main+xml"
    );
    expect(reason(inspectFile("docx", docx([], docm)))).toMatch(/macros/);
  });

  it("refuses embedded objects, ActiveX and nested archives", () => {
    expect(reason(inspectFile("docx", docx([{ name: "word/embeddings/oleObject1.bin", data: "x" }])))).toMatch(/embedded objects/);
    expect(reason(inspectFile("docx", docx([{ name: "word/activeX/activeX1.xml", data: "x" }])))).toMatch(/embedded objects/);
    expect(reason(inspectFile("docx", docx([{ name: "word/media/inner.zip", data: "PK" }])))).toMatch(/other archives/);
  });

  it("refuses encrypted entries and duplicate part names", () => {
    expect(reason(inspectFile("docx", docx([{ name: "word/x.xml", data: "x", flags: 0x801 }])))).toMatch(/Password-protected/);
    expect(reason(inspectFile("docx", docx([{ name: "word/document.xml", data: "again" }])))).toMatch(/duplicate/);
  });

  it("refuses too many parts and trailing junk after the archive", () => {
    const many = Array.from({ length: 1001 }, (_, i) => ({ name: `word/p${i}.xml`, data: "" }));
    expect(reason(inspectFile("docx", docx(many)))).toMatch(/too many parts/);
    expect(readCentralDirectory(docx()).ok).toBe(true);
    expect(readCentralDirectory(zip([{ name: "a", data: "b" }], { trailing: new Uint8Array([1, 2, 3]) })).ok).toBe(false);
  });

  it("refuses a truncated archive", () => {
    const full = docx();
    expect(inspectFile("docx", full.subarray(0, full.length - 10)).ok).toBe(false);
  });
});

describe("pdf", () => {
  const pdf = (body: string) => new TextEncoder().encode(`%PDF-1.7\n${body}\ntrailer\n%%EOF\n`);

  it("accepts a plain PDF", () => {
    expect(inspectFile("pdf", pdf("1 0 obj << /Type /Catalog >> endobj")).ok).toBe(true);
  });

  it("refuses active content, including #-escaped names", () => {
    expect(reason(inspectFile("pdf", pdf("<< /S /JavaScript /JS (app.alert(1)) >>")))).toMatch(/JavaScript/);
    expect(reason(inspectFile("pdf", pdf("<< /S /J#61vaScript >>")))).toMatch(/JavaScript/);
    expect(reason(inspectFile("pdf", pdf("<< /JS<616c657274> >>")))).toMatch(/JavaScript/);
    expect(reason(inspectFile("pdf", pdf("<< /S /Launch /F (cmd.exe) >>")))).toMatch(/launch/);
    expect(reason(inspectFile("pdf", pdf("<< /EmbeddedFiles 3 0 R >>")))).toMatch(/embedded files/);
  });

  it("refuses encrypted, fake and truncated PDFs", () => {
    expect(reason(inspectFile("pdf", pdf("<< /Encrypt 5 0 R >>")))).toMatch(/Password-protected/);
    expect(reason(inspectFile("pdf", new TextEncoder().encode("<html>%%EOF")))).toMatch(/isn't a real PDF/);
    expect(reason(inspectFile("pdf", new TextEncoder().encode("%PDF-1.4\n1 0 obj")))).toMatch(/incomplete/);
  });

  it("doesn't mistake names that merely start with JS", () => {
    expect(inspectFile("pdf", pdf("<< /JSONData (x) >>")).ok).toBe(true);
  });
});

describe("text and markdown", () => {
  it("accepts UTF-8, including non-Latin text", () => {
    expect(inspectFile("md", new TextEncoder().encode("# Notes\n\nاردو · 中文 · emoji ✓")).ok).toBe(true);
    expect(inspectFile("txt", new TextEncoder().encode("plain")).ok).toBe(true);
  });

  it("refuses invalid UTF-8 and binary content", () => {
    expect(reason(inspectFile("md", new Uint8Array([0x23, 0x20, 0xc3, 0x28])))).toMatch(/UTF-8/);
    expect(reason(inspectFile("txt", new Uint8Array([0x4d, 0x5a, 0x00, 0x90])))).toMatch(/text file/);
  });

  it("caps size", () => {
    expect(reason(inspectFile("md", new Uint8Array(1024 * 1024 + 1).fill(0x61)))).toMatch(/at most 1 MB/);
  });
});

describe("code", () => {
  const src = (t: string) => new TextEncoder().encode(t);

  it("accepts source files as text", () => {
    expect(inspectFile("py", src('from hashlib import sha256\nprint(f"Hi {name}")\n')).ok).toBe(true);
    expect(inspectFile("js", src("const xp = 420;\nconsole.log(xp);")).ok).toBe(true);
    expect(inspectFile("html", src('<!doctype html><script>alert("hi")</script>')).ok).toBe(true);
    expect(inspectFile("json", src('{"name": "Ayesha"}')).ok).toBe(true);
  });

  it("refuses a program or binary renamed to look like code", () => {
    expect(reason(inspectFile("py", new Uint8Array([0x4d, 0x5a, 0x90, 0x00])))).toMatch(/text file/);
    expect(reason(inspectFile("js", new Uint8Array([0x63, 0xc3, 0x28])))).toMatch(/UTF-8/);
    expect(reason(inspectFile("html", new Uint8Array(1024 * 1024 + 1).fill(0x61)))).toMatch(/at most 1 MB/);
  });

  it("stores every language as plain text, served only as a download", () => {
    for (const ext of CODE_EXTS) {
      const kind = kindForExt(ext)!;
      expect(kind.id).toBe("code");
      expect(kind.mime(ext)).toBe("text/plain; charset=utf-8");
      expect(kind.inline).toBe(false);
    }
  });

  it("shows code as one fenced block that nothing inside can close", () => {
    expect(codeAsMarkdown("x = 1\n", "py")).toBe("```py\nx = 1\n```");
    const sneaky = "print(1)\n```\n# Not a heading\n````";
    const md = codeAsMarkdown(sneaky, "py");
    expect(md.startsWith("`````py\n")).toBe(true);
    expect(md.endsWith("\n`````")).toBe(true);
  });
});

describe("images", () => {
  it("checks the real signature against the extension", () => {
    expect(inspectFile("png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])).ok).toBe(true);
    expect(inspectFile("jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])).ok).toBe(true);
    expect(inspectFile("webp", new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")).ok).toBe(true);
    expect(inspectFile("png", new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).ok).toBe(false);
    expect(inspectFile("jpg", new TextEncoder().encode("<svg onload=alert(1)>")).ok).toBe(false);
  });
});

describe("kinds", () => {
  it("refuses anything outside the supported set", () => {
    for (const ext of ["svg", "exe", "zip", "docm", "php", "sh", ""]) expect(inspectFile(ext, new Uint8Array([1])).ok).toBe(false);
  });

  it("narrows an assignment's list to supported kinds; empty means all supported", () => {
    expect(effectiveExts(["pdf", "zip", "PNG"])).toEqual(["pdf", "png"]);
    expect(effectiveExts([])).toContain("docx");
    expect(effectiveExts(["zip"])).toContain("pdf");
  });

  it("reads extensions and cleans display names", () => {
    expect(extOf("a/b/c.Report.DOCX")).toBe("docx");
    expect(extOf(".bashrc")).toBe("");
    expect(safeFileName('..\\evil"name<>.pdf', "pdf")).toBe(".. evil name.pdf");
    expect(safeFileName("", "md")).toBe("file.md");
  });
});
