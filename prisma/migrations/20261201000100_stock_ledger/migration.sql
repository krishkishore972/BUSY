BEGIN;
CREATE TYPE "MovementKind" AS ENUM ('RECEIPT', 'ISSUE', 'TRANSFER', 'ADJUSTMENT');
CREATE TABLE "stock_movement" (
  "id" UUID NOT NULL,
  "itemId" UUID NOT NULL,
  "kind" "MovementKind" NOT NULL,
  "quantity" DECIMAL(18,3) NOT NULL,
  "locationId" UUID,
  "sourceLocationId" UUID,
  "destinationLocationId" UUID,
  "reason" TEXT,
  "recordedById" UUID NOT NULL,
  "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "requestId" UUID NOT NULL,
  CONSTRAINT "stock_movement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "stock_movement_finite" CHECK (
    "quantity" NOT IN ('NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric)
  ),
  CONSTRAINT "stock_movement_shape" CHECK ((
    ("kind" IN ('RECEIPT', 'ISSUE') AND "quantity" > 0
      AND "locationId" IS NOT NULL AND "sourceLocationId" IS NULL
      AND "destinationLocationId" IS NULL AND "reason" IS NULL)
    OR ("kind" = 'TRANSFER' AND "quantity" > 0 AND "locationId" IS NULL
      AND "sourceLocationId" IS NOT NULL AND "destinationLocationId" IS NOT NULL
      AND "sourceLocationId" <> "destinationLocationId" AND "reason" IS NULL)
    OR ("kind" = 'ADJUSTMENT' AND "quantity" <> 0
      AND "locationId" IS NOT NULL AND "sourceLocationId" IS NULL
      AND "destinationLocationId" IS NULL AND "reason" ~ '[^[:space:]]'
      AND length("reason") <= 2000)
  ) IS TRUE),
  CONSTRAINT "stock_movement_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "item"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "stock_movement_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "stock_movement_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "stock_movement_sourceLocationId_fkey" FOREIGN KEY ("sourceLocationId") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "stock_movement_destinationLocationId_fkey" FOREIGN KEY ("destinationLocationId") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "stock_movement_requestId_key" ON "stock_movement"("requestId");
CREATE INDEX "stock_movement_itemId_recordedAt_id_idx" ON "stock_movement"("itemId", "recordedAt", "id");
CREATE INDEX "stock_movement_itemId_locationId_kind_idx" ON "stock_movement"("itemId", "locationId", "kind");
CREATE INDEX "stock_movement_itemId_sourceLocationId_idx" ON "stock_movement"("itemId", "sourceLocationId");
CREATE INDEX "stock_movement_itemId_destinationLocationId_idx" ON "stock_movement"("itemId", "destinationLocationId");
CREATE INDEX "stock_movement_recordedById_idx" ON "stock_movement"("recordedById");
CREATE INDEX "stock_movement_locationId_idx" ON "stock_movement"("locationId");
CREATE INDEX "stock_movement_sourceLocationId_idx" ON "stock_movement"("sourceLocationId");
CREATE INDEX "stock_movement_destinationLocationId_idx" ON "stock_movement"("destinationLocationId");

CREATE FUNCTION reject_stock_movement_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Stock ledger is append-only; updates, deletion and truncation are forbidden.'
    USING ERRCODE = '55000';
END;
$$;
CREATE TRIGGER stock_movement_reject_changes BEFORE UPDATE OR DELETE ON "stock_movement"
  FOR EACH ROW EXECUTE FUNCTION reject_stock_movement_mutation();
CREATE TRIGGER stock_movement_reject_truncate BEFORE TRUNCATE ON "stock_movement"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_stock_movement_mutation();
COMMIT;
