"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { submitMovement } from "@/lib/stock/submit-movement";
import { recordMovement } from "@/lib/stock/record-movement";
import type { MovementState } from "@/lib/stock/form-state";

export async function recordMovementAction(_previous: MovementState, formData: FormData): Promise<MovementState> {
  const result = await submitMovement(formData, {
    getActor: () => getActiveUser(),
    record: (actorId, input) => recordMovement(prisma, actorId, input),
    nextRequestId: randomUUID,
  });
  if (result.savedItemId) {
    revalidatePath(`/stock/${result.savedItemId}`);
    revalidatePath("/stock");
    revalidatePath("/", "layout");
  }
  // Don't expose internal routing metadata as form state.
  return { values: result.values, errors: result.errors, error: result.error, message: result.message };
}
