BEGIN;
-- Briefly prevent inventory/ledger writes during consistent initialization.
LOCK TABLE "item", "stock_movement" IN SHARE MODE;
CREATE TABLE "low_stock_episode" (
  "id" UUID NOT NULL,
  "itemId" UUID NOT NULL,
  "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMPTZ(3),
  "dismissedAt" TIMESTAMPTZ(3),
  "dismissedById" UUID,
  CONSTRAINT "low_stock_episode_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "low_stock_episode_dismissal_pair" CHECK (("dismissedAt" IS NULL) = ("dismissedById" IS NULL)),
  CONSTRAINT "low_stock_episode_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "item"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "low_stock_episode_dismissedById_fkey" FOREIGN KEY ("dismissedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "low_stock_episode_open_item_key" ON "low_stock_episode"("itemId") WHERE "resolvedAt" IS NULL;
CREATE INDEX "low_stock_episode_itemId_startedAt_id_idx" ON "low_stock_episode"("itemId", "startedAt", "id");
CREATE INDEX "low_stock_episode_resolvedAt_dismissedAt_startedAt_id_idx" ON "low_stock_episode"("resolvedAt", "dismissedAt", "startedAt", "id");
CREATE INDEX "low_stock_episode_dismissedById_idx" ON "low_stock_episode"("dismissedById");

-- Transfers have zero GLOBAL effect. SUM numeric remains exact.
WITH totals AS (
  SELECT "itemId", SUM(CASE WHEN "kind" = 'ISSUE' THEN -"quantity" ELSE "quantity" END) AS quantity
  FROM "stock_movement" WHERE "kind" <> 'TRANSFER' GROUP BY "itemId"
)
INSERT INTO "low_stock_episode" ("id", "itemId")
SELECT gen_random_uuid(), i."id"
FROM "item" i LEFT JOIN totals t ON t."itemId" = i."id"
WHERE i."archivedAt" IS NULL AND COALESCE(t.quantity, 0::numeric) <= i."reorderLevel";
COMMIT;
