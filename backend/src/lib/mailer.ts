import { createTransport, type Transporter } from 'nodemailer';
import { config, isSampleDomain } from '../config.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export const mailEnabled = config.brevoApiKey !== '' || config.smtpUrl !== '';
let transport: Transporter | undefined;

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Brevo's web API. Render's free plan blocks the SMTP ports, and this goes over HTTPS. */
export async function sendWithBrevo({ to, subject, text }: Mail, post = fetch): Promise<void> {
  const [, name, email] = /^(.+) <(.+)>$/.exec(config.emailFrom)!;
  const res = await post('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.brevoApiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: { name, email },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: `<p style="white-space:pre-line">${escapeHtml(text)}</p>`,
    }),
    signal: AbortSignal.timeout(config.mailTimeoutMs),
  });
  if (!res.ok) throw new Error(`Brevo answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export async function sendMail(mail: Mail): Promise<void> {
  // The demo accounts have no mailbox, and mail that bounces harms the sender's reputation.
  if (isSampleDomain(mail.to.slice(mail.to.lastIndexOf('@') + 1))) return;
  if (config.brevoApiKey) return sendWithBrevo(mail);
  transport ??= createTransport({
    url: config.smtpUrl,
    connectionTimeout: config.mailTimeoutMs,
    socketTimeout: config.mailTimeoutMs,
  });
  await transport.sendMail({ from: config.emailFrom, ...mail });
}
