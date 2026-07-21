import sgMail from "@sendgrid/mail";

let configured = false;

function getClient() {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SENDGRID_API_KEY environment variable is required");
  }

  if (!configured) {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    configured = true;
  }

  return sgMail;
}

interface SendTicketReplyEmailInput {
  to: string;
  toName?: string | null;
  subject: string;
  text: string;
  html: string;
}

// Sends a ticket reply back to the customer's real inbox. `israrx.in` is domain-authenticated
// in SendGrid (SPF/DKIM verified), so SENDGRID_FROM_EMAIL must be an address on that domain.
export async function sendTicketReplyEmail({ to, toName, subject, text, html }: SendTicketReplyEmailInput) {
  if (!process.env.SENDGRID_FROM_EMAIL) {
    throw new Error("SENDGRID_FROM_EMAIL environment variable is required");
  }

  await getClient().send({
    to: toName ? { email: to, name: toName } : to,
    from: process.env.SENDGRID_FROM_EMAIL,
    subject,
    text,
    html,
  });
}
