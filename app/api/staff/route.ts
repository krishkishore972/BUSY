import { auth } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";
import { createStaffHandler } from "@/lib/accounts/create-staff-handler";
import { provisionAccount } from "@/lib/accounts/provision-account";

export const POST = createStaffHandler({
  trustedOrigin: process.env.BETTER_AUTH_URL
    ? new URL(process.env.BETTER_AUTH_URL).origin
    : undefined,
  getActor: async (headers) => {
    const session = await auth.api.getSession({ headers });
    if (!session) return null;
    return prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, isActive: true },
    });
  },
  createStaff: (input) => provisionAccount(prisma, input, "STAFF"),
});
