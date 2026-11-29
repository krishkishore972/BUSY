import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import type { PrismaClient } from "../../generated/prisma/client.ts";
import {
  createStaffSchema,
  type CreateStaffInput,
} from "../validations/accounts.ts";
import { createProvisioningOptions } from "./provisioning-options.ts";

export class AccountExistsError extends Error {}
export class ManagerExistsError extends Error {}

// This module has no public endpoint and never forwards account/session cookies.
export async function provisionAccount(
  prisma: PrismaClient,
  input: CreateStaffInput,
  role: "STAFF" | "MANAGER",
) {
  const values = createStaffSchema.parse(input);
  return prisma.$transaction(
    async (tx) => {
      if (role === "MANAGER") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('inventory:first-manager', 0))`;
        if (
          await tx.user.findFirst({
            where: { role: "MANAGER" },
            select: { id: true },
          })
        ) {
          throw new ManagerExistsError("A manager already exists.");
        }
      }
      // Serialize duplicate email attempts, including the separate bootstrap path.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${values.email}, 0))`;
      if (
        await tx.user.findFirst({
          where: { email: { equals: values.email, mode: "insensitive" } },
          select: { id: true },
        })
      ) {
        throw new AccountExistsError("An account already uses that email.");
      }

      const provisioning = betterAuth({
        ...createProvisioningOptions(role),
        // The outer Prisma transaction owns commit/rollback; no nested transaction.
        database: prismaAdapter(tx, {
          provider: "postgresql",
          transaction: false,
        }),
      });
      const result = await provisioning.api.signUpEmail({ body: values });
      // Read canonical data rather than returning an auth response or synthetic user.
      return tx.user.findUniqueOrThrow({
        where: { id: result.user.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
        },
      });
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}
