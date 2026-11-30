"use server";

import { revalidatePath } from "next/cache";
import { getActiveUser } from "@/app/lib/session";
import { prisma } from "@/app/lib/prisma";
import { submitCreateLocation } from "@/lib/locations/create-location-submission";
import type { CreateLocationState } from "@/lib/locations/form-state";

export async function createLocationAction(
  _previousState: CreateLocationState,
  formData: FormData,
): Promise<CreateLocationState> {
  const state = await submitCreateLocation(formData, {
    getActor: () => getActiveUser(),
    createLocation: (data) => prisma.location.create({
      data,
      select: { id: true, name: true },
    }),
  });
  if (state.createdLocation) revalidatePath("/manager/locations");
  return state;
}
