import { locationPageSchema } from "../validations/locations.ts";

export const LOCATION_PAGE_SIZE = 20;

export async function readLocationPage<T>(
  requestedPage: unknown,
  repository: {
    count: () => Promise<number>;
    findPage: (skip: number, take: number) => Promise<T[]>;
  },
) {
  const total = await repository.count();
  const totalPages = Math.max(1, Math.ceil(total / LOCATION_PAGE_SIZE));
  const page = Math.min(locationPageSchema.parse(requestedPage), totalPages);
  const rows = await repository.findPage((page - 1) * LOCATION_PAGE_SIZE, LOCATION_PAGE_SIZE);
  return { rows, total, page, totalPages };
}
