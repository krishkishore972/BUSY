BEGIN;

CREATE TABLE "location" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "location_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "location_name_nonblank" CHECK ("name" ~ '[^[:space:]]')
);

CREATE TABLE "location_assignment" (
    "userId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "assignedById" UUID NOT NULL,
    "assignedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "location_assignment_pkey" PRIMARY KEY ("userId", "locationId")
);

CREATE INDEX "location_createdById_idx" ON "location"("createdById");
CREATE INDEX "location_assignment_locationId_idx" ON "location_assignment"("locationId");
CREATE INDEX "location_assignment_assignedById_idx" ON "location_assignment"("assignedById");

ALTER TABLE "location" ADD CONSTRAINT "location_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "location_assignment" ADD CONSTRAINT "location_assignment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "location_assignment" ADD CONSTRAINT "location_assignment_locationId_fkey"
    FOREIGN KEY ("locationId") REFERENCES "location"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "location_assignment" ADD CONSTRAINT "location_assignment_assignedById_fkey"
    FOREIGN KEY ("assignedById") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
