```slc
@block TASK BE-P9-01
priority: high
intent: "Replace the hand-rolled UI layer with reviewable, open-source primitives on the existing Wise Portals theme"
scope: phase-9
depends_on: BE-P8-06

content:
  decisions:
    - "Tailwind v4 (CSS-first @theme) with the shadcn/ui token contract: primary stays Google blue #1a73e8; accent is the subtle hover surface, as shadcn expects"
    - "shadcn/ui components vendored into src/components/ui (Radix via the radix-ui package, sonner, cmdk). Source is committed, so nothing changes on an npm update"
    - "Icons: Hugeicons free set (MIT) behind ONE adapter, src/components/icons.tsx. Pages import names from the adapter only, so swapping the icon set is a one-file change"
    - "Section artwork images (announcements, assignments, leaderboard) removed; empty states use a single icon"
    - "Dates are formatted with an explicit locale (en-GB) AND an explicit IANA zone (src/lib/datetime.ts). The server renders in the class's zone, the browser switches to the viewer's zone after mount, so server and client HTML always match (fixes React #418 hydration errors)"
  removed_dependencies: [lucide-react, tailwindcss-animate, autoprefixer, next-themes, "@radix-ui/react-slot"]
  acceptance:
    - "No component imports an icon package directly"
    - "No toLocaleString/toLocaleDateString without an explicit locale in client components"
    - "Light and dark themes both pass contrast on text and status colours"
@end
```
