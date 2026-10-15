/**
 * Storage key rules for private submission files.
 *
 * A submission file lives at exactly:
 *
 *   {portal_id}/{student_id}/submissions/{assignment_id}/{random uuid}[.ext]
 *
 * and the SERVER mints that key (requestUploadTargetsAction). Until now the key
 * then travelled back through the browser and was stored as sent, so a student
 * could submit someone else's key — and because downloads sign whatever key the
 * row holds, the app would hand them a working link to it. These helpers are the
 * single definition of "a key this student may use for this assignment", applied
 * when a submission is saved AND again when a download link is signed.
 */

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const EXT = "(?:\\.[a-z0-9]{1,10})?";

function escape(id: string): string {
  // Ids are UUIDs, but never splice caller input into a RegExp unescaped.
  return id.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The folder a student's files for one assignment must live under. */
export function submissionFolder(portalId: string, studentId: string, assignmentId: string): string {
  return `${portalId}/${studentId}/submissions/${assignmentId}/`;
}

/**
 * True only for a key the server could have minted for this student on this
 * assignment. Pass `assignmentId: null` to accept any of the student's
 * assignments in that portal (used when signing a download, where the row
 * already ties the file to its submission).
 */
export function isOwnSubmissionPath(
  path: string,
  portalId: string,
  studentId: string,
  assignmentId: string | null
): boolean {
  if (typeof path !== "string" || path.length > 512) return false;
  const assignment = assignmentId ? escape(assignmentId) : UUID;
  const pattern = new RegExp(
    `^${escape(portalId)}/${escape(studentId)}/submissions/${assignment}/${UUID}${EXT}$`
  );
  return pattern.test(path);
}

/**
 * Fee payment proofs (migration 0031) follow the same rule, one folder per due:
 *
 *   {portal_id}/{student_id}/fees/{due_id}/{random uuid}.{ext}
 *
 * The server mints the key; the database checks the folder again when the
 * claim is recorded (fees_claim_payment), and signing a link checks it here.
 */
export function feeProofFolder(portalId: string, studentId: string, dueId: string): string {
  return `${portalId}/${studentId}/fees/${dueId}/`;
}

export function isOwnFeeProofPath(path: string, portalId: string, studentId: string, dueId: string): boolean {
  if (typeof path !== "string" || path.length > 300) return false;
  const pattern = new RegExp(`^${escape(portalId)}/${escape(studentId)}/fees/${escape(dueId)}/${UUID}${EXT}$`);
  return pattern.test(path);
}
