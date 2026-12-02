import { demoCategories, demoItems } from "./catalog.ts";
import type { ItemInput } from "../validations/items.ts";

// Lookup/create adapters use the real guarded services in the CLI. No update or
// delete capability is accepted here, including for fixtures edited after seeding.
export async function seedDemoCatalog(repository: {
  findCategory: (name: string) => Promise<{ id: string } | null>;
  createCategory: (name: string) => Promise<{ id: string; created: boolean }>;
  findItem: (sku: string) => Promise<{ id: string } | null>;
  createItem: (input: ItemInput) => Promise<{ created: boolean }>;
}) {
  const result = { categoriesCreated: 0, categoriesSkipped: 0, itemsCreated: 0, itemsSkipped: 0 };
  const categoryIds = new Map<string, string>();
  for (const name of demoCategories) {
    const existing = await repository.findCategory(name);
    if (existing) {
      categoryIds.set(name, existing.id);
      result.categoriesSkipped++;
    } else {
      const saved = await repository.createCategory(name);
      categoryIds.set(name, saved.id);
      if (saved.created) result.categoriesCreated++;
      else result.categoriesSkipped++;
    }
  }
  for (const fixture of demoItems) {
    if (await repository.findItem(fixture.sku)) {
      result.itemsSkipped++;
      continue;
    }
    const { category, ...input } = fixture;
    const categoryId = categoryIds.get(category);
    if (!categoryId) throw new Error("Demo category lookup failed.");
    const saved = await repository.createItem({ ...input, categoryId });
    if (saved.created) result.itemsCreated++;
    else result.itemsSkipped++;
  }
  return result;
}
