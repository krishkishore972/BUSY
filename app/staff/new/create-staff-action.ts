"use server";

import { getActiveUser } from "@/app/lib/session";
import { prisma } from "@/app/lib/prisma";
import { provisionAccount } from "@/lib/accounts/provision-account";
import { submitCreateStaff } from "@/lib/accounts/create-staff-submission";
import type { CreateStaffState } from "./create-staff-state";

export async function createStaffAction(
  _previousState: CreateStaffState,
  formData: FormData,
): Promise<CreateStaffState> {
  return submitCreateStaff(formData, {
    getActor: () => getActiveUser(),
    createStaff: (input) => provisionAccount(prisma, input, "STAFF"),
  });
}
