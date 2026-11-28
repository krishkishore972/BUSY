import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "./prisma";
import { createAuthOptions } from "./auth-options";

export const auth = betterAuth({
  ...createAuthOptions(async (userId) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isActive: true },
    });
    return user?.isActive === true;
  }),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  // Forward Better Auth's Set-Cookie headers from Server Actions to the browser.
  plugins: [nextCookies()],
});
