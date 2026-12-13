/**
 * Mailjet over HTTPS (api.mailjet.com:443).
 * Production hosts often block outbound SMTP :587, which caused
 * "Connection timeout" on MessInvitation.last_invitation_error.
 *
 * MAIL_USER / MAIL_PASS are the Mailjet API key + secret (same as SMTP auth).
 */

function parseFrom(from) {
  const value = String(from || "").trim();
  const match = value.match(/^(.*)<([^>]+)>$/);

  if (match) {
    return {
      Name: match[1].trim().replace(/^"|"$/g, "") || "MessWise",
      Email: match[2].trim(),
    };
  }

  return {
    Name: "MessWise",
    Email: value || process.env.MAIL_FROM,
  };
}

function requireMailConfig() {
  const apiKey = process.env.MAIL_USER;
  const apiSecret = process.env.MAIL_PASS;

  if (!apiKey || !apiSecret) {
    throw new Error("MAIL_USER and MAIL_PASS are required for Mailjet");
  }

  return { apiKey, apiSecret };
}

async function sendViaMailjetApi({ from, to, subject, html, text }) {
  const { apiKey, apiSecret } = requireMailConfig();
  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");

  const payload = {
    Messages: [
      {
        From: parseFrom(from || `MessWise <${process.env.MAIL_FROM}>`),
        To: [{ Email: String(to).trim() }],
        Subject: subject,
        HTMLPart: html,
        ...(text ? { TextPart: text } : {}),
      },
    ],
  };

  const response = await fetch("https://api.mailjet.com/v3.1/send", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail =
      body?.ErrorMessage ||
      body?.Messages?.[0]?.Errors?.[0]?.ErrorMessage ||
      JSON.stringify(body).slice(0, 300);
    throw new Error(`Mailjet send failed (${response.status}): ${detail}`);
  }

  const message = body?.Messages?.[0];
  const status = message?.Status;
  const messageId = message?.To?.[0]?.MessageID || message?.CustomID || `mailjet-${Date.now()}`;

  if (status && status !== "success") {
    const err =
      message?.Errors?.[0]?.ErrorMessage || `Mailjet status: ${status}`;
    throw new Error(err);
  }

  return {
    messageId: String(messageId),
    accepted: [String(to).trim()],
    rejected: [],
    response: `Mailjet ${status || "ok"}`,
  };
}

const transporter = {
  sendMail(mailOptions) {
    return sendViaMailjetApi(mailOptions);
  },
  async verify() {
    const { apiKey, apiSecret } = requireMailConfig();
    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
    const response = await fetch("https://api.mailjet.com/v3/REST/sender", {
      headers: { Authorization: `Basic ${auth}` },
    });

    if (!response.ok) {
      throw new Error(`Mailjet verify failed (${response.status})`);
    }

    return true;
  },
};

export default transporter;
