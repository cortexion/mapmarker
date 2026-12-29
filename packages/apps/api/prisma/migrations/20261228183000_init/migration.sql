CREATE SCHEMA IF NOT EXISTS "public";

CREATE TABLE "Map" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "creatorIP" TEXT NOT NULL,
    "region" TEXT NOT NULL DEFAULT 'finland',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Map_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Marker" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "creatorIP" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mapId" TEXT NOT NULL,

    CONSTRAINT "Marker_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Map_slug_key" ON "Map"("slug");
CREATE INDEX "Map_creatorIP_idx" ON "Map"("creatorIP");
CREATE INDEX "Map_region_deletedAt_idx" ON "Map"("region", "deletedAt");
CREATE INDEX "Map_createdAt_idx" ON "Map"("createdAt");
CREATE INDEX "Marker_mapId_createdAt_idx" ON "Marker"("mapId", "createdAt");
CREATE INDEX "Marker_creatorIP_idx" ON "Marker"("creatorIP");

ALTER TABLE "Marker"
ADD CONSTRAINT "Marker_mapId_fkey"
FOREIGN KEY ("mapId") REFERENCES "Map"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
