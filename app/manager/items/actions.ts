"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { changeItem, type ItemCommand } from "@/lib/items/change-item";
import { submitItem } from "@/lib/items/submit-item";
import type { ItemState } from "@/lib/items/form-state";

async function perform(operation: ItemCommand["operation"], formData: FormData) {
  const state = await submitItem(operation, formData, {
    getActor: () => getActiveUser(),
    change: (actorId, command) => changeItem(prisma, actorId, command),
  });
  if (state.savedId) {
    revalidatePath("/manager/items");
    revalidatePath(`/manager/items/${state.savedId}`);
    revalidatePath("/stock");
    revalidatePath(`/stock/${state.savedId}`);
    revalidatePath("/", "layout");
    if (operation === "create") redirect(`/manager/items/${state.savedId}`);
  }
  return state;
}

export async function createItemAction(_state: ItemState, formData: FormData) {
  return perform("create", formData);
}
export async function editItemAction(_state: ItemState, formData: FormData) {
  return perform("edit", formData);
}
export async function archiveItemAction(_state: ItemState, formData: FormData) {
  return perform("archive", formData);
}
export async function restoreItemAction(_state: ItemState, formData: FormData) {
  return perform("restore", formData);
}
