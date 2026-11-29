import { getActiveUser } from "@/app/lib/session";
import { prisma } from "@/app/lib/prisma";
import { createStaffHandler } from "@/lib/accounts/create-staff-handler";
import { provisionAccount } from "@/lib/accounts/provision-account";

export const POST = createStaffHandler({
  trustedOrigin: process.env.BETTER_AUTH_URL
    ? new URL(process.env.BETTER_AUTH_URL).origin
    : undefined,
  getActor: (headers) => getActiveUser(headers),
  createStaff: (input) => provisionAccount(prisma, input, "STAFF"),
});
