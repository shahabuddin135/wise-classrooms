# Foundations: spacing, type, color, icons, navigation, targets

The detailed visual system behind the quick rules in SKILL.md. Read the section
you need when making concrete decisions.

- [Spacing & grid](#spacing--grid)
- [Typography](#typography)
- [Color](#color)
- [Iconography](#iconography)
- [Responsive navigation](#responsive-navigation)
- [Touch & pointer targets](#touch--pointer-targets)

---

## Spacing & grid

Use a **4/8 spacing scale**. The point isn't the specific pixels — it's that a
small, repeated set of values creates predictable relationships, so people read
grouping and hierarchy without conscious effort. Inconsistent spacing is one of
the loudest "AI made this" tells.

A dependable rhythm:

```
4px    fine adjustments (icon-to-label nudge)
8px    tight alignment inside a control
12px   compact padding (dense lists, chips)
16px   standard card / container padding
24px   gap between cards
32px   gap between subsections
40px   break between major sections
```

- **One column on mobile.** Expand to two content columns on desktop only when the
  reading order stays unambiguous. Multi-column that scrambles reading order is
  worse than a longer single column.
- **Create hierarchy with space, not decoration.** Reach for padding and grouping
  before borders, shadows, and background tints. Heavy ornament to separate things
  that whitespace could separate is slop.
- **Generous section spacing** lets people visually "chunk" a page fast, which
  matters most on small screens and for stressed or novice users.

---

## Typography

Use **one sans-serif family** and a **small role-based scale**. More families and
more sizes almost always means less hierarchy, not more.

| Role          | Typical use                                   |
|---------------|-----------------------------------------------|
| Display       | The page/product name — used once             |
| Headline      | Major section titles ("Assignments", "Orders")|
| Title         | Card titles ("Homework 3", "Invoice #204")    |
| Label         | Buttons, chips, due dates, metadata           |
| Body          | Instructions, descriptions, feedback          |
| Body small    | Helper text, captions                         |

- **Strong size/weight contrast** between headings and body so scanning works.
- **Literal, verb-led labels.** Apple's writing guidance is blunt: prioritize
  clarity, lead actions with verbs, don't be cute. "Save changes," not "Commit."
- **No decorative fonts** for interface text; keep body copy at comfortable size
  and line-height (≥1.4) with accessible contrast.
- Don't make people decode metaphorical labels ("Momentum," "Boosters") when a
  plain word ("Progress," "Assignments") exists.

---

## Color

Color is reinforcement, not the message. Two rules carry most of the weight:

1. **Never convey meaning by color alone.** Every status — success, error, warning,
   "late," "locked," "unsaved" — pairs **text + icon + color**. Color-blind users
   and everyone scanning quickly rely on the text/icon; the color is a bonus.
2. **Meet contrast minimums.** Body text at WCAG AA (4.5:1; large text 3:1).
   Important non-text UI — chip outlines, input borders, focus rings, icons that
   carry meaning — needs ≥3:1 against its background.

Beyond that: use a restrained palette (a neutral scale plus one or two accents),
reserve your strongest accent for the primary action so it stays special, and keep
semantic colors (success/warning/error) consistent everywhere. A rainbow of
per-card colors is the "everything dashboard" slop signature.

---

## Iconography

- **One icon family**, familiar metaphors, consistent weight/size that aligns with
  your type.
- **Icon + text for anything primary.** Icon-only is fine only for well-known
  secondary utilities (More `⋯`, Info, Share, Close) — and even then a tooltip
  should name them.
- **Tooltips label, they don't teach.** A tooltip can say what an icon does; it
  must never carry a workflow explanation or essential instructions, because it's
  hover/tap-gated and invisible until triggered.
- Don't invent novel icons for core actions. A guessing game about what a glyph
  means is pure interaction cost.

---

## Responsive navigation

Match the pattern to the screen size, and keep the count small:

- **Mobile:** a bottom navigation bar (or a compact top set) with **3–5**
  destinations. Beyond five, people stop using it as a map.
- **Tablet:** a navigation rail (icons + short labels) along the side.
- **Desktop:** a sticky side rail or a section outline that can expose deeper
  anchors the phone UI omits.
- **Reflow, don't hide.** When you narrow to phone width, collapse secondary
  content *below* the main content rather than forcing two-dimensional scrolling.
  Content should reflow into one column at 320px with no horizontal page scroll.
- Major destinations should be **obvious anchors**, not buried in an ambiguous
  menu, whenever they'd reasonably fit.

---

## Touch & pointer targets

Real-world tapping — thumbs, motion, kids, gloves, small phones — is unforgiving.

- **Floor:** WCAG 2.2 sets a 24×24 CSS px minimum (with spacing exceptions).
- **Aim:** ~**44×44 CSS px** (Apple) / ~**48dp** (Material) for interactive
  controls; ~1cm physical is the human-factors sweet spot.
- **Oversize the primary mobile actions** — the Submit, Buy, Continue, Next that
  the whole flow hinges on.
- **Space destructive away from benign.** Never place Delete flush against Save;
  give irreversible actions separation (and confirmation — see
  security-privacy.md).
- List rows and primary buttons should be comfortably hit with one thumb without
  precision aiming.