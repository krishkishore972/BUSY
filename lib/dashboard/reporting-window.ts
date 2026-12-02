import { Prisma } from "../../generated/prisma/client.ts";

export const BUSINESS_TIME_ZONE = "Asia/Kolkata";
export type ReportingWindow = {
  dayStart: string; weekStart: string; chartStart: string;
  dayLabel: string; weekLabel: string; weeks: string[];
};

export function reportingWindowSql(asOf: Date) {
  if (!(asOf instanceof Date) || !Number.isFinite(asOf.getTime())) throw new RangeError("Invalid dashboard clock.");
  // PostgreSQL's date_trunc('week') starts on Monday. Convert the instant into
  // business wall time first, truncate there, then convert boundaries back to UTC.
  // Bind/return explicit UTC ISO strings so raw Date serialization/decoding
  // cannot shift instants when the database session timezone is not UTC.
  return Prisma.sql`
    WITH local_clock AS (SELECT ${asOf.toISOString()}::timestamptz AT TIME ZONE ${BUSINESS_TIME_ZONE} AS local_time),
    boundaries AS (
      SELECT date_trunc('day', local_time) AS day_start,
             date_trunc('week', local_time) AS week_start FROM local_clock
    )
    SELECT to_char((day_start AT TIME ZONE ${BUSINESS_TIME_ZONE}) AT TIME ZONE 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "dayStart",
           to_char((week_start AT TIME ZONE ${BUSINESS_TIME_ZONE}) AT TIME ZONE 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "weekStart",
           to_char(((week_start - interval '7 weeks') AT TIME ZONE ${BUSINESS_TIME_ZONE}) AT TIME ZONE 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "chartStart",
           to_char(day_start, 'YYYY-MM-DD') AS "dayLabel",
           to_char(week_start, 'YYYY-MM-DD') AS "weekLabel",
           ARRAY(SELECT to_char(week, 'YYYY-MM-DD')
                 FROM generate_series(week_start - interval '7 weeks', week_start, interval '1 week') AS week
                 ORDER BY week) AS weeks
    FROM boundaries`;
}
