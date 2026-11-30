"use server";

import { revalidatePath } from "next/cache";
import { getActiveUser } from "@/app/lib/session";
import { prisma } from "@/app/lib/prisma";
import { changeAssignment, type AssignmentOperation } from "@/lib/assignments/change-assignment";
import { submitAssignment } from "@/lib/assignments/submit-assignment";
import type { AssignmentState } from "@/lib/assignments/form-state";

async function perform(operation: AssignmentOperation, formData: FormData) {
  const state = await submitAssignment(operation, formData, {
    getActor: () => getActiveUser(),
    change: (actorId, input, kind) => changeAssignment(prisma, actorId, input, kind),
  });
  if (state.success) revalidatePath("/manager/assignments");
  return state;
}

export async function assignStaffAction(_previousState: AssignmentState, formData: FormData) {
  return perform("assign", formData);
}

export async function unassignStaffAction(_previousState: AssignmentState, formData: FormData) {
  return perform("unassign", formData);
}
