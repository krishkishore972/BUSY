BEGIN;

CREATE TYPE "ItemEventKind" AS ENUM ('CREATED', 'FIELD_CHANGED', 'ARCHIVED', 'RESTORED', 'NOTE');

CREATE TABLE "item_event" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "kind" "ItemEventKind" NOT NULL,
    "actorId" UUID NOT NULL,
    "fieldName" TEXT,
    "oldValue" JSONB,
    "newValue" JSONB,
    "noteText" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "item_event_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "item_event_payload_shape" CHECK ((
        (
            "kind" = 'CREATED'
            AND "fieldName" IS NULL AND "noteText" IS NULL
            AND "oldValue" IS NULL AND jsonb_typeof("newValue") = 'object'
        ) OR (
            "kind" = 'FIELD_CHANGED'
            AND "fieldName" IN ('sku', 'name', 'description', 'unitOfMeasure', 'reorderLevel', 'categoryId')
            AND "noteText" IS NULL
            AND "oldValue" IS NOT NULL AND "newValue" IS NOT NULL
            AND "oldValue" <> "newValue"
        ) OR (
            "kind" = 'ARCHIVED'
            AND "fieldName" = 'archivedAt' AND "noteText" IS NULL
            AND "oldValue" = 'null'::jsonb AND jsonb_typeof("newValue") = 'string'
        ) OR (
            "kind" = 'RESTORED'
            AND "fieldName" = 'archivedAt' AND "noteText" IS NULL
            AND jsonb_typeof("oldValue") = 'string' AND "newValue" = 'null'::jsonb
        ) OR (
            "kind" = 'NOTE'
            AND "fieldName" IS NULL AND "oldValue" IS NULL AND "newValue" IS NULL
            AND "noteText" ~ '[^[:space:]]'
        )
    ) IS TRUE)
);

CREATE INDEX "item_event_itemId_createdAt_id_idx" ON "item_event"("itemId", "createdAt", "id");
CREATE INDEX "item_event_actorId_idx" ON "item_event"("actorId");

ALTER TABLE "item_event" ADD CONSTRAINT "item_event_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "item"("id")
    ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "item_event" ADD CONSTRAINT "item_event_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE FUNCTION reject_item_event_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Item event history is append-only; updates, deletion, and truncation are forbidden.'
        USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER item_event_reject_changes
    BEFORE UPDATE OR DELETE ON "item_event"
    FOR EACH ROW EXECUTE FUNCTION reject_item_event_mutation();

CREATE TRIGGER item_event_reject_truncate
    BEFORE TRUNCATE ON "item_event"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_item_event_mutation();

COMMIT;
