```slc
@block TASK FE-P7-05
priority: high
intent: "Replace the colour per kind of thing with a restrained palette: six roles, the blue brand kept"
scope: phase-7
depends_on: [arch/shared_ui.shared_ui_module]
estimate: 150

content:
  - "The owner: too colourful and wrongly coloured to look professional. Ten section hues, ten world hues and eight avatar hues made every page a rainbow, and colour stopped meaning anything"
  - "Roles (globals.css @utility tone-brand|neutral|success|warning|danger|gold; src/lib/ui/tones.ts TONE): brand = where you are and what you can act on; neutral = everything else; success = done, approved, passed, online; warning = needs attention; danger = wrong, late, urgent, live, destructive; gold = XP, badges, top rank"
  - "Kinds (class, assignment, resource...) are neutral tiles told apart by icon and label; only XP keeps a colour"
  - "Sidebar: grey icons; the current item alone wears the brand"
  - "Panels are plain cards: no coloured top stripe or tinted header; the icon tile carries the role"
  - "Course: every world wears the brand, no gradient headers or thick stripes; lesson pages brand"
  - "Avatars and classroom cards neutral; notifications brand while unread, grey once read, status colours only for approvals, changes requested, rejections, XP"
  - "Emails: brand for everything except approved (green), changes requested (amber), rejected (red)"
  - "The numeric tone-{hue} utility and tone-quiet are gone"

acceptance_criteria:
  - "tones.test.ts: six roles defined in globals.css; every section and kind uses a role; only XP is not neutral; no tone class outside the palette anywhere in src"
  - "screenshots light, dark and phone reviewed; tsc and lint clean"
@end
```
