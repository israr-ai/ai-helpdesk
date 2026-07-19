// Escapes plain text and converts newlines to <br>, so it can be safely
// rendered as HTML. Mirrors the backfill logic in
// prisma/migrations/20260719041939_add_reply_body_html/migration.sql.
export function textToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  return escaped.replace(/\n/g, "<br>");
}
