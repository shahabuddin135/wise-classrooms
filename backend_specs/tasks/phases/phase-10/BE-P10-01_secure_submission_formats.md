```slc
@block TASK BE-P10-01
priority: critical
intent: "Let students hand in Word, PDF, Markdown and text files without letting a file attack the app, the teacher or the server"
scope: phase-10
depends_on: BE-P9-05

content:
  supported_kinds:
    source: "src/lib/files/kinds.ts (shared by browser and server)"
    kinds: "pdf ≤25 MB · docx ≤15 MB · md ≤1 MB · txt ≤1 MB · png/jpg/jpeg/webp ≤10 MB"
    rule: "An extension outside this list is refused at upload, at submit and in the database, whatever an assignment's settings say. An empty allow-list means every supported kind, never 'any file'."

  inspection:
    source: "src/lib/files/inspect.ts (pure; tested in inspect.test.ts)"
    runs: "In submitAssignmentAction on the STORED object (downloaded as service_role after the size check), never on what the browser declared"
    pdf: "%PDF- header, %%EOF trailer; refuses /Encrypt, /JavaScript, /JS, /Launch, /EmbeddedFile(s), /RichMedia, /XFA after decoding #xx name escapes"
    docx: >
      Central directory parsed WITHOUT inflating: ≤1000 entries, each ≤50 MB and
      ≤100 MB total declared, ratio ≤100:1 on entries over 1 MB; refuses ZIP64,
      split archives, trailing data, encrypted entries, methods other than
      store/deflate, traversal/absolute/backslash/control-char names, duplicate
      names, vbaProject.bin, word/embeddings, ActiveX, nested archives. Only
      [Content_Types].xml is inflated, capped at 256 KB, and must declare a
      regular Word main part (not macroEnabled or a template).
    text: "Valid UTF-8 (fatal decoder), no NUL bytes"
    images: "Signature must match the extension; SVG is not a supported kind"
    on_refusal: "The object is deleted from storage and the student sees the specific reason"
    recorded: "size from storage, content type from the verified kind, display name sanitised — nothing taken from the browser"

  serving:
    - "Signed URLs for everything except images carry download=<name> (Content-Disposition: attachment); a PDF is never rendered by a tab on the storage origin"
    - "Markdown/text preview: getSubmissionFileTextAction re-authorizes and re-inspects, then SafeMarkdown renders it with skipHtml, http(s)/mailto-only links, and images replaced by their alt text (no remote loads)"
    - "Authorization shared by both actions (authorizeSubmissionFile): submitter or portal teacher, and the key must be inside the submitter's own folder"

  database: "0022 submit_assignment refuses any extension outside the supported set, including when allowed_ext is empty (verified in Postgres: .exe/.html/.svg/.zip/.docm/no extension refused; .docx/.md accepted)"

  ui:
    teacher: "Assignment form: accepted-file checkboxes per kind and files-per-submission; defaults to PDF, Word, Markdown and images"
    student: "File picker limited to the allowed extensions, per-file size and type problems shown before upload, progress per file, their own files listed in version history"

  verification:
    unit: "21 inspector tests with hand-built hostile archives, plus real LibreOffice DOCX and PDF output"
    end_to_end: >
      Browser against a production build: real .docx/.pdf/.md accepted with
      server-decided types; macro .docx, 80 MB zip bomb, embedded-object .docx,
      PDF with JavaScript, HTML renamed .pdf, SVG renamed .png all refused and
      removed from storage; teacher download arrives as an attachment; Markdown
      preview renders tables and text with no script, img or javascript: link.

  known_limits:
    - "A PDF dictionary inside a compressed object stream is invisible to a byte scan; containment is the attachment-only download"
    - "Legacy .doc, .odt and archives are not accepted; a student must export to PDF or .docx"
@end
```
