import { inflateRawSync } from "node:zlib";
import { kindForExt } from "./kinds";

/**
 * Byte-level checks on an uploaded submission file.
 *
 * The extension is only a claim. Each kind is verified from its actual bytes,
 * and the checks are written so that inspecting a hostile file costs us almost
 * nothing: a ZIP is read through its central directory WITHOUT decompressing
 * it (the one small XML part we must read is inflated with a hard output cap),
 * so a zip bomb is refused by its declared sizes before any of it is expanded.
 *
 * What each kind must pass:
 *   pdf       %PDF- header, %%EOF trailer, not encrypted, no JavaScript,
 *             launch actions, embedded files, rich media or XFA forms
 *   docx      a real ZIP with a Word main part; no encryption, ZIP64, traversal
 *             or duplicate names, nested archives, embedded objects, ActiveX or
 *             macros (including a macro-enabled .docm renamed to .docx); entry
 *             count, total size and compression ratio capped
 *   md, txt   valid UTF-8, no NUL bytes
 *   code      the same (.py, .js, .html …): text only, stored as text/plain
 *   images    PNG / JPEG / WebP signature (no SVG: it is a script container)
 *
 * Limits of the PDF check: a dictionary inside a compressed object stream isn't
 * visible to a byte scan. That is why PDFs are also only ever served as
 * downloads from the storage domain, never rendered in our origin.
 */

export type Inspection = { ok: true; kind: string } | { ok: false; reason: string };

const fail = (reason: string): Inspection => ({ ok: false, reason });

export function inspectFile(ext: string, bytes: Uint8Array): Inspection {
  const kind = kindForExt(ext);
  if (!kind) return fail("This type of file isn't accepted.");
  if (bytes.length === 0) return fail("The file is empty.");
  if (bytes.length > kind.maxBytes) return fail(`${kind.label} files can be at most ${Math.round(kind.maxBytes / 1048576)} MB.`);

  switch (kind.id) {
    case "pdf":
      return inspectPdf(bytes);
    case "docx":
      return inspectDocx(bytes);
    case "markdown":
    case "text":
    case "code":
      return inspectText(bytes, kind.id);
    case "image":
      return inspectImage(ext.toLowerCase(), bytes);
  }
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

function inspectText(bytes: Uint8Array, kind: string): Inspection {
  if (bytes.includes(0)) return fail("This doesn't look like a text file.");
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return fail("The file isn't valid UTF-8 text. Save it as UTF-8 and try again.");
  }
  return { ok: true, kind };
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

function startsWith(bytes: Uint8Array, sig: number[], at = 0): boolean {
  if (bytes.length < at + sig.length) return false;
  return sig.every((b, i) => bytes[at + i] === b);
}

function inspectImage(ext: string, bytes: Uint8Array): Inspection {
  const png = startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const jpeg = startsWith(bytes, [0xff, 0xd8, 0xff]);
  const webp = startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
  const matches = ext === "png" ? png : ext === "webp" ? webp : jpeg;
  return matches ? { ok: true, kind: "image" } : fail(`This isn't a real .${ext} image.`);
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

/** PDF names may hide letters as #xx escapes (/J#61vaScript); undo that before searching. */
function decodePdfNames(text: string): string {
  return text.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

const PDF_ACTIVE = [
  { re: /\/JavaScript\b/, what: "JavaScript" },
  { re: /\/JS[\s/<(\[]/, what: "JavaScript" },
  { re: /\/Launch\b/, what: "a launch action" },
  { re: /\/EmbeddedFiles?\b/, what: "embedded files" },
  { re: /\/RichMedia\b/, what: "embedded media" },
  { re: /\/XFA\b/, what: "an XFA form" },
];

function inspectPdf(bytes: Uint8Array): Inspection {
  const head = latin1(bytes.subarray(0, 1024));
  if (!head.includes("%PDF-")) return fail("This isn't a real PDF.");
  const tail = latin1(bytes.subarray(Math.max(0, bytes.length - 4096)));
  if (!tail.includes("%%EOF")) return fail("The PDF looks incomplete. Export it again and re-upload.");

  const text = decodePdfNames(latin1(bytes));
  if (/\/Encrypt\b/.test(text)) return fail("Password-protected PDFs can't be accepted. Save an unprotected copy.");
  for (const { re, what } of PDF_ACTIVE) {
    if (re.test(text)) return fail(`This PDF contains ${what}, which isn't allowed. Print or export it to a plain PDF.`);
  }
  return { ok: true, kind: "pdf" };
}

function latin1(bytes: Uint8Array): string {
  // Chunked so a 25 MB file doesn't blow the argument limit of fromCharCode.
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return out;
}

// ---------------------------------------------------------------------------
// DOCX (ZIP)
// ---------------------------------------------------------------------------

export const ZIP_LIMITS = {
  maxEntries: 1000,
  maxTotalUncompressed: 100 * 1024 * 1024,
  maxEntryUncompressed: 50 * 1024 * 1024,
  /** Ratio only judged on entries big enough for it to matter. */
  ratioFloorBytes: 1024 * 1024,
  maxRatio: 100,
  maxContentTypesBytes: 256 * 1024,
};

type ZipEntry = {
  name: string;
  flags: number;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

const NESTED_ARCHIVE = /\.(zip|jar|7z|rar|gz|tgz|tar|bz2|xz|cab|iso|docx|docm|dotm|xlsx|xlsm|pptx|pptm|odt|apk)$/i;

function inspectDocx(bytes: Uint8Array): Inspection {
  if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return fail("This isn't a real .docx file.");
  const parsed = readCentralDirectory(bytes);
  if (!parsed.ok) return fail(parsed.reason);
  const entries = parsed.entries;

  const names = new Set<string>();
  let total = 0;
  for (const e of entries) {
    if (e.flags & 0x1) return fail("Password-protected documents can't be accepted.");
    if (e.method !== 0 && e.method !== 8) return fail("This .docx uses an unsupported compression method.");
    if (!safeEntryName(e.name)) return fail("This .docx contains an unsafe file path.");
    const key = e.name.toLowerCase();
    if (names.has(key)) return fail("This .docx contains duplicate parts.");
    names.add(key);

    if (e.uncompressedSize > ZIP_LIMITS.maxEntryUncompressed) return fail("This .docx is too large once unpacked.");
    total += e.uncompressedSize;
    if (total > ZIP_LIMITS.maxTotalUncompressed) return fail("This .docx is too large once unpacked.");
    if (
      e.uncompressedSize > ZIP_LIMITS.ratioFloorBytes &&
      e.uncompressedSize / Math.max(1, e.compressedSize) > ZIP_LIMITS.maxRatio
    ) {
      return fail("This .docx is compressed suspiciously heavily and can't be accepted.");
    }

    if (/(^|\/)vbaproject\.bin$/i.test(e.name) || /(^|\/)vbadata\.xml$/i.test(e.name)) {
      return fail("Documents with macros can't be accepted. Save it as a regular .docx.");
    }
    if (/^word\/(embeddings|activex)\//i.test(e.name) || /(^|\/)activex\d*\.(xml|bin)$/i.test(e.name)) {
      return fail("Documents with embedded objects can't be accepted. Remove them and save again.");
    }
    if (NESTED_ARCHIVE.test(e.name)) return fail("Documents containing other archives can't be accepted.");
  }

  if (!names.has("[content_types].xml") || !names.has("word/document.xml")) {
    return fail("This isn't a real Word document.");
  }

  const ct = entries.find((e) => e.name.toLowerCase() === "[content_types].xml")!;
  const xml = readSmallEntry(bytes, ct, ZIP_LIMITS.maxContentTypesBytes);
  if (xml === null) return fail("This Word document is damaged.");
  if (/macroEnabled|vbaProject|ms-office\.activeX/i.test(xml)) {
    return fail("Documents with macros can't be accepted. Save it as a regular .docx.");
  }
  if (!/wordprocessingml\.document\.main\+xml/i.test(xml)) {
    return fail("This isn't a regular Word document (templates and macro documents aren't accepted).");
  }
  return { ok: true, kind: "docx" };
}

function safeEntryName(name: string): boolean {
  if (name.length === 0 || name.length > 512) return false;
  // eslint-disable-next-line no-control-regex
  if (/[ -\\:]/.test(name)) return false;
  if (name.startsWith("/")) return false;
  return !name.split("/").some((seg) => seg === ".." || seg === ".");
}

const u16 = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8);
const u32 = (b: Uint8Array, o: number) => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;

type CentralDirectory = { ok: true; entries: ZipEntry[] } | { ok: false; reason: string };

/** Parse the central directory. Reads offsets and sizes only; decompresses nothing. */
export function readCentralDirectory(bytes: Uint8Array): CentralDirectory {
  const bad = (reason = "This file is damaged or isn't a valid archive."): CentralDirectory => ({ ok: false, reason });
  const EOCD = 0x06054b50;
  const minEocd = 22;
  if (bytes.length < minEocd) return bad();

  let eocd = -1;
  const stop = Math.max(0, bytes.length - minEocd - 0xffff);
  for (let i = bytes.length - minEocd; i >= stop; i--) {
    if (u32(bytes, i) === EOCD && i + minEocd + u16(bytes, i + 20) === bytes.length) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return bad();

  const diskNo = u16(bytes, eocd + 4);
  const cdDisk = u16(bytes, eocd + 6);
  const entriesOnDisk = u16(bytes, eocd + 8);
  const totalEntries = u16(bytes, eocd + 10);
  const cdSize = u32(bytes, eocd + 12);
  const cdOffset = u32(bytes, eocd + 16);

  if (totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    return bad("This file uses a ZIP64 layout, which isn't accepted.");
  }
  if (diskNo !== 0 || cdDisk !== 0 || entriesOnDisk !== totalEntries) return bad("Split archives aren't accepted.");
  if (totalEntries === 0) return bad();
  if (totalEntries > ZIP_LIMITS.maxEntries) return bad("This file contains too many parts.");
  if (cdOffset + cdSize > eocd) return bad();

  const entries: ZipEntry[] = [];
  let p = cdOffset;
  for (let n = 0; n < totalEntries; n++) {
    if (p + 46 > eocd || u32(bytes, p) !== 0x02014b50) return bad();
    const flags = u16(bytes, p + 8);
    const method = u16(bytes, p + 10);
    const compressedSize = u32(bytes, p + 20);
    const uncompressedSize = u32(bytes, p + 24);
    const nameLen = u16(bytes, p + 28);
    const extraLen = u16(bytes, p + 30);
    const commentLen = u16(bytes, p + 32);
    const localHeaderOffset = u32(bytes, p + 42);
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      return bad("This file uses a ZIP64 layout, which isn't accepted.");
    }
    const nameEnd = p + 46 + nameLen;
    if (nameEnd > eocd) return bad();
    const rawName = bytes.subarray(p + 46, nameEnd);
    let name: string;
    try {
      name = flags & 0x800 ? new TextDecoder("utf-8", { fatal: true }).decode(rawName) : latin1(rawName);
    } catch {
      return bad();
    }
    if (localHeaderOffset + 30 > cdOffset) return bad();
    entries.push({ name, flags, method, compressedSize, uncompressedSize, localHeaderOffset });
    p = nameEnd + extraLen + commentLen;
  }
  if (p !== cdOffset + cdSize) return bad();
  return { ok: true, entries };
}

/** Inflate one small entry with a hard output cap. Null if it is damaged or bigger than declared. */
function readSmallEntry(bytes: Uint8Array, e: ZipEntry, cap: number): string | null {
  if (e.uncompressedSize > cap) return null;
  const o = e.localHeaderOffset;
  if (u32(bytes, o) !== 0x04034b50) return null;
  const start = o + 30 + u16(bytes, o + 26) + u16(bytes, o + 28);
  const end = start + e.compressedSize;
  if (end > bytes.length) return null;
  const data = bytes.subarray(start, end);
  try {
    const out = e.method === 0 ? Buffer.from(data) : inflateRawSync(data, { maxOutputLength: cap });
    if (out.length !== e.uncompressedSize) return null;
    return new TextDecoder("utf-8", { fatal: false }).decode(out);
  } catch {
    return null;
  }
}
