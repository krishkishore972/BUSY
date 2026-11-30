import { z } from "zod";

export const PAGE_SIZE = 20;
export const pageNumberSchema = z.coerce.number().int().min(1).max(1_000_000).catch(1);

export async function readPage<T>(
  requestedPage: unknown,
  repository: {
    count: () => Promise<number>;
    findPage: (skip: number, take: number) => Promise<T[]>;
  },
) {
  const total = await repository.count();
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumberSchema.parse(requestedPage), totalPages);
  const rows = await repository.findPage((page - 1) * PAGE_SIZE, PAGE_SIZE);
  return { rows, total, page, totalPages };
}
