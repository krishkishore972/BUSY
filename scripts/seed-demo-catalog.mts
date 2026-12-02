// Explicit manual add-only seed. Never run automatically during install/build.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { changeCategory } from "../lib/categories/change-category.ts";
import { CategoryError } from "../lib/categories/errors.ts";
import { changeItem } from "../lib/items/change-item.ts";
import { ItemError } from "../lib/items/errors.ts";
import { itemIdSchema } from "../lib/validations/items.ts";
import { seedDemoCatalog } from "../lib/demo/seed-catalog.ts";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required. No demo data added.");
  process.exitCode = 1;
} else {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const requested = process.env.DEMO_MANAGER_ID;
    if (requested && !itemIdSchema.safeParse(requested).success) throw new Error("Invalid manager selection");
    const managers = await prisma.user.findMany({
      where: { role: "MANAGER", isActive: true, ...(requested ? { id: requested } : {}) },
      select: { id: true }, take: 2,
    });
    if (managers.length !== 1) {
      console.error("Select exactly one active manager using DEMO_MANAGER_ID. No demo data added.");
      process.exitCode = 1;
    } else {
      const actorId = managers[0].id;
      const findCategory = (name: string) => prisma.category.findFirst({
        where: { name: { equals: name, mode: "insensitive" } }, select: { id: true },
      });
      const result = await seedDemoCatalog({
        findCategory,
        createCategory: async (name) => {
          try {
            return { ...await changeCategory(prisma, actorId, { name }), created: true };
          } catch (error) {
            if (error instanceof CategoryError && error.code === "DUPLICATE") {
              const existing = await findCategory(name);
              if (existing) return { ...existing, created: false };
            }
            throw error;
          }
        },
        findItem: (sku) => prisma.item.findFirst({
          where: { sku: { equals: sku, mode: "insensitive" } }, select: { id: true },
        }),
        createItem: async (input) => {
          try {
            await changeItem(prisma, actorId, { operation: "create", input });
            return { created: true };
          } catch (error) {
            if (error instanceof ItemError && error.code === "DUPLICATE") return { created: false };
            throw error;
          }
        },
      });
      console.log("Demo catalogue seed complete:", result);
      console.log("Existing records were not overwritten. No accounts or stock movements were created.");
    }
  } catch {
    console.error("Demo seed stopped. Check connectivity, migrations and manager selection. Already-added demo rows are safe to keep; rerun skips existing names/SKUs. Secrets suppressed.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
