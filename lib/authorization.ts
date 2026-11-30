export type AuthActor = { role: string; isActive: boolean } | null;
export type IdentifiedActor = (NonNullable<AuthActor> & { id: string }) | null;

export function managerAccessError(actor: AuthActor) {
  if (!actor?.isActive) {
    return { status: 401, message: "Authentication required. Please sign in again." };
  }
  if (actor.role !== "MANAGER") {
    return { status: 403, message: "Manager access required." };
  }
  return null;
}
