import { managerAccessError, type IdentifiedActor } from "../authorization.ts";
import { dismissAlertSchema } from "../validations/alerts.ts";
import { AlertError } from "./dismiss-alert.ts";
import { initialDismissAlertState, type DismissAlertState } from "./form-state.ts";

export async function submitDismissal(formData: FormData, dependencies: {
  getActor: () => Promise<IdentifiedActor>;
  dismiss: (actorId: string, input: { episodeId: string }) => Promise<{ changed: boolean }>;
}): Promise<DismissAlertState & { success?: boolean }> {
  try {
    const actor = await dependencies.getActor();
    const denied = managerAccessError(actor);
    if (denied || !actor) return { ...initialDismissAlertState, error: denied?.message ?? "Authentication required." };
    const parsed = dismissAlertSchema.safeParse({ episodeId: formData.get("episodeId") });
    if (!parsed.success) return { ...initialDismissAlertState, errors: parsed.error.flatten().fieldErrors };
    const result = await dependencies.dismiss(actor.id, parsed.data);
    return { ...initialDismissAlertState, success: true,
      message: result.changed ? "Alert dismissed for everyone until the next low-stock episode." : "This alert is already dismissed." };
  } catch (error) {
    if (error instanceof AlertError) return { ...initialDismissAlertState, error: error.message };
    const code = typeof error === "object" && error !== null && "code" in error
      && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : undefined;
    console.error("[alerts] Dismissal failed", { code });
    return { ...initialDismissAlertState, error: "Unable to dismiss the alert. Please try again." };
  }
}
