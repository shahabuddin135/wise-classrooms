/**
 * The product's name, in one place (MEMORY D48).
 *
 * Everything a person reads takes it from here: page titles, the installable
 * app, emails, the sidebars, the landing page. Internal names stay as they are
 * (the portals table, portal_id, /p/{slug} links, the repository), because no
 * one sees them and renaming them would break links already shared.
 *
 * Plain data with no imports, so server code, client code and email templates
 * can all use it.
 */
export const BRAND = {
  name: "Wise Classroom",
  /** One line for metadata, the manifest and link previews. */
  description: "Run your classes, attendance, fees and coursework in one simple place, from any phone.",
} as const;
