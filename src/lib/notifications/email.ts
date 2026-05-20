type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

type SendOrderConfirmationInput = {
  to: string;
  orderNumber: string;
  trackingUrl: string;
};

export function extractCustomerEmail(notes: string | null) {
  if (!notes) return "";
  const parts = notes
    .split("\n")
    .flatMap((line) => line.split("|"))
    .map((item) => item.trim())
    .filter(Boolean);
  const token = parts.find((item) => {
    const lower = item.toLowerCase();
    return lower.startsWith("customer email:") || lower.startsWith("email:");
  });
  return token?.split(":").slice(1).join(":").trim() ?? "";
}

export async function sendEmail(input: SendEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || process.env.NOREPLY_EMAIL;

  if (!apiKey || !fromEmail) {
    return { ok: false, skipped: true as const };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Email send failed: ${body || response.statusText}`);
  }

  return { ok: true, skipped: false as const };
}

export async function sendOrderConfirmationEmail(input: SendOrderConfirmationInput) {
  const subject = `Order Confirmed: ${input.orderNumber}`;
  const text = [
    "Thank you for your order.",
    `Your Order ID for tracking is: ${input.orderNumber}`,
    `Track your order here: ${input.trackingUrl}`,
  ].join("\n");
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6;">
      <h2>Thank you for your order</h2>
      <p>Your Order ID for tracking is:</p>
      <p style="font-size: 18px; font-weight: 700;">${input.orderNumber}</p>
      <p><a href="${input.trackingUrl}">Track your order</a></p>
    </div>
  `;

  return sendEmail({ to: input.to, subject, text, html });
}

