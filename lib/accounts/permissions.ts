export type AccountActor = { role: string; isActive: boolean } | null;

export function staffCreationAccessError(actor: AccountActor) {
  if (!actor?.isActive) {
    return { status: 401, message: "Authentication required. Please sign in again." };
  }
  if (actor.role !== "MANAGER") {
    return { status: 403, message: "Manager access required." };
  }
  return null;
}
