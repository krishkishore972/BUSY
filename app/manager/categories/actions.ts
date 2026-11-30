"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { getActiveUser } from "@/app/lib/session";
import { changeCategory } from "@/lib/categories/change-category";
import { submitCategory } from "@/lib/categories/submit-category";
import type { CategoryState } from "@/lib/categories/form-state";

async function perform(operation: "create" | "edit", formData: FormData) {
  const state = await submitCategory(operation, formData, {
    getActor: () => getActiveUser(),
    change: (actorId, input, categoryId) => changeCategory(prisma, actorId, input, categoryId),
  });
  if (state.success) revalidatePath("/manager/categories");
  return state;
}

export async function createCategoryAction(_previousState: CategoryState, formData: FormData) {
  return perform("create", formData);
}

export async function editCategoryAction(_previousState: CategoryState, formData: FormData) {
  return perform("edit", formData);
}
