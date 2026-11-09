import { PUBLIC_PAGES, parseTrafficRange, changePercent } from '../analytics/traffic.js';

// Dependency injection allows the same SQL to be verified in an isolated schema.
export function createTrafficService(prisma) {
  return {
    async record(event, now = new Date()) {
      return prisma.$transaction(async (tx) => {
        // One short shared lock makes deduplication and limits atomic across instances.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(1447318093, 1)`;
        const duplicate = await tx.$queryRaw`SELECT 1 FROM "WebsitePageView" WHERE "eventId" = ${event.eventId}::uuid`;
        if (duplicate.length) return { accepted: true, duplicate: true };
        const [counts] = await tx.$queryRaw`
          SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE "visitorId" = ${event.visitorId}::uuid)::int AS visitor
          FROM "WebsitePageView" WHERE "createdAt" >= ${new Date(now.getTime() - 60_000)}`;
        if (counts.total >= 2000 || counts.visitor >= 120) return { accepted: false, retryAfter: 60 };
        await tx.$executeRaw`
          INSERT INTO "WebsitePageView" ("eventId", "visitorId", "sessionId", "path", "createdAt")
          VALUES (${event.eventId}::uuid, ${event.visitorId}::uuid, ${event.sessionId}::uuid, ${event.path}, ${now})`;
        await tx.$executeRaw`
          INSERT INTO "WebsiteTrafficState" ("id", "activatedAt") VALUES (1, ${now}) ON CONFLICT ("id") DO NOTHING`;
        return { accepted: true, duplicate: false };
      }, { maxWait: 3000, timeout: 5000 });
    },

    async report(params, now = new Date(), timeZone = process.env.APP_TIME_ZONE || 'Asia/Jakarta') {
      const range = parseTrafficRange(params, now, timeZone);
      return prisma.$transaction(async (tx) => {
        const [bounds] = await tx.$queryRaw`
          SELECT ${range.startDate}::date::timestamp AT TIME ZONE ${timeZone} AS start,
            LEAST((${range.endDate}::date + 1)::timestamp AT TIME ZONE ${timeZone}, ${now}) AS "end",
            (${range.startDate}::date - ${range.days}::int)::timestamp AT TIME ZONE ${timeZone} AS "previousStart"`;
        const { start, end, previousStart } = bounds;
        // Compare the same elapsed duration, including a partially completed current day.
        const previousEnd = new Date(previousStart.getTime() + end.getTime() - start.getTime());
        const [state] = await tx.$queryRaw`SELECT "activatedAt" FROM "WebsiteTrafficState" WHERE id = 1`;
        const activatedAt = state?.activatedAt || null;
        const hasCoverage = Boolean(activatedAt && activatedAt < end);
        const comparisonAvailable = Boolean(activatedAt && activatedAt <= previousStart);
        const counts = await tx.$queryRaw`
          SELECT CASE WHEN "createdAt" >= ${start} THEN 'current' ELSE 'previous' END AS period,
            COUNT(*)::int AS pageviews, COUNT(DISTINCT "sessionId")::int AS sessions,
            COUNT(DISTINCT "visitorId")::int AS visitors
          FROM "WebsitePageView"
          WHERE ("createdAt" >= ${start} AND "createdAt" < ${end})
             OR ("createdAt" >= ${previousStart} AND "createdAt" < ${previousEnd})
          GROUP BY 1`;
        const zero = { pageviews: 0, sessions: 0, visitors: 0 };
        const current = hasCoverage ? { ...zero, ...counts.find((row) => row.period === 'current') } : null;
        const previous = comparisonAvailable ? { ...zero, ...counts.find((row) => row.period === 'previous') } : null;
        const hourly = range.days === 1;
        const bucket = hourly ? 'hour' : 'day';
        const trend = await tx.$queryRaw`
          WITH buckets AS (
            SELECT generate_series(
              date_trunc(${bucket}, ${start}::timestamptz AT TIME ZONE ${timeZone}),
              date_trunc(${bucket}, (${end}::timestamptz - interval '1 microsecond') AT TIME ZONE ${timeZone}),
              CASE WHEN ${hourly} THEN interval '1 hour' ELSE interval '1 day' END
            ) AS local_start
          ), counts AS (
            SELECT date_trunc(${bucket}, "createdAt" AT TIME ZONE ${timeZone}) AS local_start,
              COUNT(*)::int AS pageviews, COUNT(DISTINCT "sessionId")::int AS sessions,
              COUNT(DISTINCT "visitorId")::int AS visitors
            FROM "WebsitePageView" WHERE "createdAt" >= ${start} AND "createdAt" < ${end} GROUP BY 1
          )
          SELECT to_char(b.local_start, 'YYYY-MM-DD"T"HH24:MI:SS') AS label,
            b.local_start AT TIME ZONE ${timeZone} AS start,
            (b.local_start + CASE WHEN ${hourly} THEN interval '1 hour' ELSE interval '1 day' END) AT TIME ZONE ${timeZone} AS "end",
            COALESCE(c.pageviews, 0)::int AS pageviews, COALESCE(c.sessions, 0)::int AS sessions,
            COALESCE(c.visitors, 0)::int AS visitors
          FROM buckets b LEFT JOIN counts c USING (local_start) ORDER BY b.local_start`;
        const pages = await tx.$queryRaw`
          SELECT "path", COUNT(*)::int AS pageviews FROM "WebsitePageView"
          WHERE "createdAt" >= ${start} AND "createdAt" < ${end}
          GROUP BY "path" ORDER BY pageviews DESC, "path" LIMIT 10`;
        return {
          activatedAt,
          generatedAt: now,
          range: { ...range, start, end, previousStart, previousEnd, granularity: hourly ? 'hour' : 'day' },
          coverage: !hasCoverage ? 'unavailable' : activatedAt > start ? 'partial' : 'complete',
          comparisonAvailable,
          current,
          previous,
          changes: previous && current ? Object.fromEntries(['pageviews', 'sessions', 'visitors'].map((key) => [key, changePercent(current[key], previous[key])])) : null,
          trend: trend.map((point) => ({
            ...point,
            coverage: !activatedAt || activatedAt >= point.end ? 'unavailable' : activatedAt > point.start ? 'partial' : 'complete',
            ...(!activatedAt || activatedAt >= point.end ? { pageviews: null, sessions: null, visitors: null } : {})
          })),
          pages: pages.map((page) => ({ ...page, name: PUBLIC_PAGES[page.path], percentage: current?.pageviews ? Math.round(page.pageviews / current.pageviews * 1000) / 10 : 0 }))
        };
      }, { isolationLevel: 'RepeatableRead', timeout: 10_000 });
    }
  };
}
