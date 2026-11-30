import type { PrismaClient } from "../../generated/prisma/client.ts";
import { managerAccessError } from "../authorization.ts";
import { categorySchema, editCategorySchema, type CategoryInput } from "../validations/categories.ts";
import { CategoryError } from "./errors.ts";

export async function changeCategory(
  prisma: PrismaClient,
  managerId: string,
  input: CategoryInput,
  categoryId?: string,
) {
  const values = categoryId === undefined
    ? categorySchema.parse(input)
    : editCategorySchema.parse({ ...input, categoryId });
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "user" WHERE "id" = ${managerId}::uuid FOR UPDATE`;
      const manager = await tx.user.findUnique({
        where: { id: managerId }, select: { role: true, isActive: true },
      });
      if (managerAccessError(manager)) throw new CategoryError("FORBIDDEN");
      if (categoryId !== undefined) {
        return tx.category.update({
          where: { id: categoryId },
          // Editing cannot overwrite creator or category identity.
          data: { name: values.name },
          select: { id: true, name: true },
        });
      }
      return tx.category.create({
        data: { name: values.name, createdById: managerId },
        select: { id: true, name: true },
      });
    }, { maxWait: 10_000, timeout: 30_000 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "P2002") throw new CategoryError("DUPLICATE");
      if (error.code === "P2025") throw new CategoryError("NOT_FOUND");
    }
    throw error;
  }
}
