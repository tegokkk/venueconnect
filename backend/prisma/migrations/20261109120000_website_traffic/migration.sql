CREATE TABLE "WebsiteTrafficState" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "activatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebsiteTrafficState_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WebsiteTrafficState_singleton" CHECK ("id" = 1)
);

CREATE TABLE "WebsitePageView" (
    "eventId" UUID NOT NULL,
    "visitorId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "path" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebsitePageView_pkey" PRIMARY KEY ("eventId"),
    CONSTRAINT "WebsitePageView_public_path" CHECK ("path" IN ('/', '/gedung', '/gedung/[slug]', '/jadwal', '/prosedur', '/bantuan'))
);

CREATE INDEX "WebsitePageView_createdAt_idx" ON "WebsitePageView"("createdAt");
CREATE INDEX "WebsitePageView_visitorId_createdAt_idx" ON "WebsitePageView"("visitorId", "createdAt");
