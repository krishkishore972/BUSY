const messages = {
  FORBIDDEN: "An active manager account is required. Please sign in again.",
  STAFF_NOT_FOUND: "That staff member no longer exists. Reload and choose another.",
  INVALID_STAFF_ROLE: "Only STAFF accounts can be assigned to locations.",
  LOCATION_NOT_FOUND: "That location no longer exists. Reload and choose another.",
  ALREADY_ASSIGNED: "This staff member is already assigned to that location.",
  SELECTION_CHANGED: "The staff member or location changed. Reload and try again.",
} as const;

export class AssignmentError extends Error {
  readonly code: keyof typeof messages;
  readonly field?: "userId" | "locationId";

  constructor(code: keyof typeof messages, field?: "userId" | "locationId") {
    super(messages[code]);
    this.code = code;
    this.field = field;
  }
}
