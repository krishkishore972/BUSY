export class ItemError extends Error {
  readonly code: "FORBIDDEN" | "DUPLICATE" | "NOT_FOUND" | "CATEGORY";
  constructor(code: ItemError["code"]) {
    super({
      FORBIDDEN: "An active manager account is required. Please sign in again.",
      DUPLICATE: "This SKU already exists (ignoring letter case), possibly on an archived item.",
      NOT_FOUND: "That item no longer exists. Reload the page.",
      CATEGORY: "That category no longer exists. Choose another category.",
    }[code]);
    this.code = code;
  }
}
