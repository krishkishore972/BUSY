BEGIN;

CREATE TABLE "category" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "category_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "category_name_nonblank" CHECK ("name" ~ '[^[:space:]]')
);

CREATE TABLE "item" (
    "id" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "unitOfMeasure" TEXT NOT NULL,
    "reorderLevel" DECIMAL(18,3) NOT NULL,
    "categoryId" UUID NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "item_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "item_sku_nonblank" CHECK ("sku" ~ '[^[:space:]]'),
    CONSTRAINT "item_name_nonblank" CHECK ("name" ~ '[^[:space:]]'),
    CONSTRAINT "item_unit_nonblank" CHECK ("unitOfMeasure" ~ '[^[:space:]]'),
    CONSTRAINT "item_reorder_nonnegative" CHECK (
        "reorderLevel" >= 0 AND "reorderLevel" <> 'NaN'::numeric
    )
);

-- SQL expression indexes preserve display case while enforcing uniqueness.
-- Prisma's model syntax cannot represent these; keep them in future migrations.
CREATE UNIQUE INDEX "category_name_ci_key" ON "category" (lower("name"));
CREATE UNIQUE INDEX "item_sku_ci_key" ON "item" (lower("sku"));
CREATE INDEX "category_createdById_idx" ON "category"("createdById");
CREATE INDEX "item_categoryId_idx" ON "item"("categoryId");
CREATE INDEX "item_createdById_idx" ON "item"("createdById");
CREATE INDEX "item_archivedAt_idx" ON "item"("archivedAt");

ALTER TABLE "category" ADD CONSTRAINT "category_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "item" ADD CONSTRAINT "item_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "category"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "item" ADD CONSTRAINT "item_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
