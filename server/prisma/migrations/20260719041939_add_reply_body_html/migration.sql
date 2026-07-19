-- AlterTable
ALTER TABLE "ticket_reply" ADD COLUMN "bodyHtml" TEXT;

-- Backfill existing rows: HTML-escape the plain text body and convert
-- newlines to <br>, mirroring server/src/lib/textToHtml.ts's derivation
-- logic so old and new rows stay consistent.
UPDATE "ticket_reply"
SET "bodyHtml" = replace(
  replace(
    replace(
      replace(
        replace(
          replace("body", '&', '&amp;'),
          '<', '&lt;'
        ),
        '>', '&gt;'
      ),
      '"', '&quot;'
    ),
    '''', '&#39;'
  ),
  E'\n', '<br>'
);

-- AlterTable
ALTER TABLE "ticket_reply" ALTER COLUMN "bodyHtml" SET NOT NULL;
