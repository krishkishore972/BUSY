export class StockError extends Error {
  readonly code: "AUTH" | "FORBIDDEN" | "ITEM" | "ARCHIVED" | "LOCATION" | "INSUFFICIENT" | "CONFLICT";
  constructor(code: StockError["code"]) {
    super({
      AUTH: "An active account is required. Please sign in again.",
      FORBIDDEN: "You do not have permission for this movement. Staff transfers require assignment to both locations.",
      ITEM: "That item no longer exists.",
      ARCHIVED: "This item is archived. Restore it before recording movements.",
      LOCATION: "A selected location no longer exists. Reload and try again.",
      INSUFFICIENT: "Insufficient stock at the affected location. This movement would make stock negative.",
      CONFLICT: "This request was already used for another movement. Reload before recording a new movement.",
    }[code]);
    this.code = code;
  }
}
