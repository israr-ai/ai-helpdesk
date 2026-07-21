-- Ticket dashboard stats, computed inside Postgres so the aggregation logic lives
-- in one place regardless of which client (API route, a future report, etc.) reads it.
CREATE OR REPLACE FUNCTION get_ticket_stats()
RETURNS TABLE (
  total_tickets integer,
  open_tickets integer,
  resolved_by_ai_count integer,
  resolved_by_ai_percentage double precision,
  average_resolution_time_ms double precision
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    COUNT(*)::int AS total_tickets,
    COUNT(*) FILTER (WHERE status IN ('new', 'processing', 'open'))::int AS open_tickets,
    COUNT(*) FILTER (WHERE "resolvedByAi")::int AS resolved_by_ai_count,
    CASE
      WHEN COUNT(*) = 0 THEN 0
      ELSE COUNT(*) FILTER (WHERE "resolvedByAi")::double precision / COUNT(*) * 100
    END AS resolved_by_ai_percentage,
    AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) * 1000) FILTER (WHERE "resolvedAt" IS NOT NULL)
      AS average_resolution_time_ms
  FROM ticket;
$$;

-- Ticket volume for each of the trailing 30 days (including today). generate_series
-- fills in every day so a day with zero tickets still gets a zero row instead of a gap.
CREATE OR REPLACE FUNCTION get_daily_ticket_counts()
RETURNS TABLE (
  day date,
  count integer
)
LANGUAGE sql
STABLE
AS $$
  SELECT d::date AS day, COUNT(t.id)::int AS count
  FROM generate_series(CURRENT_DATE - INTERVAL '29 days', CURRENT_DATE, INTERVAL '1 day') AS d
  LEFT JOIN ticket t ON t."createdAt"::date = d::date
  GROUP BY d
  ORDER BY d;
$$;
