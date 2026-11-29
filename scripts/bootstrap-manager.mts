// Manual first-manager bootstrap; never expose this script through an HTTP route.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { bootstrapManagerSchema } from "../lib/validations/accounts.ts";
import {
  provisionAccount,
  AccountExistsError,
  ManagerExistsError,
} from "../lib/accounts/provision-account.ts";

const parsed = bootstrapManagerSchema.safeParse({
  name: process.env.BOOTSTRAP_MANAGER_NAME,
  email: process.env.BOOTSTRAP_MANAGER_EMAIL,
  password: process.env.BOOTSTRAP_MANAGER_PASSWORD,
  databaseURL: process.env.DATABASE_URL,
  authSecret: process.env.BETTER_AUTH_SECRET,
  authURL: process.env.BETTER_AUTH_URL,
});

if (!parsed.success) {
  console.error("Bootstrap configuration is missing or invalid. See docs/account-provisioning.md.");
  process.exitCode = 1;
} else {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: parsed.data.databaseURL }),
  });
  try {
    await provisionAccount(prisma, {
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
    }, "MANAGER");
    console.log("First manager created. Sign in at /login. Remove bootstrap credentials from your environment.");
  } catch (error) {
    if (error instanceof AccountExistsError || error instanceof ManagerExistsError) {
      console.error("Bootstrap refused: a manager or matching account already exists. No existing account was changed.");
    } else {
      console.error("Manager bootstrap failed. Check database connectivity and configuration. Secrets suppressed.");
    }
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
