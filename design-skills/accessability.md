# Accessibility

Accessibility is a design decision made continuously, not a QA pass bolted on at
the end. These checks come from WCAG's success criteria; treat them as design
requirements. Meeting them makes the interface better for *everyone*, not only
users with disabilities — good contrast, big targets, and clear labels help the
tired, the rushed, the small-screened, and the sunlit-outdoors too.

## The checklist

- **Text contrast meets WCAG AA** — 4.5:1 for body text, 3:1 for large text. Go
  higher than the minimum for dense or long-form reading content.
- **Non-text contrast ≥3:1** for meaningful UI: input borders, focus rings, chip
  outlines, and icons that carry meaning.
- **Visible focus indicators** on every interactive element — a clear, thick focus
  ring with at least a 3:1 change against the unfocused state. Never remove focus
  outlines without replacing them with something equally visible.
- **Target size** meets at least 24×24 CSS px (WCAG floor); aim for ~44×44 for
  primary controls. See foundations.md.
- **No meaning by color alone** — pair every status color with text and/or an icon.
- **Labels and instructions are present** wherever input is required, and are
  persistent (not placeholder-only).
- **Errors are identified in text** and say what's wrong and how to fix it (see
  states-and-copy.md).
- **Headings and labels are descriptive** — real section/card titles, not vague
  repeats like "Item," "Card," or "Section 2."
- **Link/button purpose is clear in context** — "Open chapter notes PDF," not
  "Click here" / "Read more" with no context.
- **Text alternatives** — meaningful images have alt text; decorative images have
  empty alt; icon-only controls have accessible names.
- **Captions and transcripts** for prerecorded video/audio with speech.
- **Reflow at 320 CSS px wide** — content reflows to one column with no loss of
  content or function and no horizontal page scroll.
- **Zoom to 200%** without breaking layout or hiding content.
- **Keyboard operable** — every action reachable and operable by keyboard in a
  logical order; no keyboard traps; visible focus throughout.
- **Respect motion preferences** — honor `prefers-reduced-motion`; don't rely on
  animation to convey state, and avoid autoplaying motion or sound.
- **Semantic structure** — use real headings, lists, buttons, and landmarks so
  assistive tech can navigate; don't fake a button with a non-interactive `div`.

## How to work

Fold these in as you make each decision — pick the accessible color while choosing
the palette, size the target while placing the button, write the label while
adding the field. Retrofitting accessibility is far more expensive and usually
produces visible compromises. When you can, sanity-check contrast values and target
sizes explicitly rather than eyeballing them.