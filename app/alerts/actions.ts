"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { dismissAlert } from "@/lib/alerts/dismiss-alert";
import { submitDismissal } from "@/lib/alerts/submit-dismissal";
import type { DismissAlertState } from "@/lib/alerts/form-state";

export async function dismissAlertAction(_previous: DismissAlertState, formData: FormData): Promise<DismissAlertState> {
  const result = await submitDismissal(formData, {
    getActor: () => getActiveUser(),
    dismiss: (actorId, input) => dismissAlert(prisma, actorId, input),
  });
  if (result.success) {
    revalidatePath("/alerts");
    revalidatePath("/", "layout");
  }
  return { error: result.error, errors: result.errors, message: result.message };
}
