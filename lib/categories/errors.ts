export class CategoryError extends Error {
  readonly code: "FORBIDDEN" | "DUPLICATE" | "NOT_FOUND";

  constructor(code: CategoryError["code"]) {
    super(code === "DUPLICATE" ? "A category with this name already exists (ignoring letter case)."
      : code === "NOT_FOUND" ? "That category no longer exists. Reload the page."
        : "An active manager account is required. Please sign in again.");
    this.code = code;
  }
}
