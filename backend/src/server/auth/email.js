import nodemailer from 'nodemailer';

export async function sendAuthEmail({ to, subject, text }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER, SMTP_PASSWORD } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !Number.isInteger(port) || port <= 0 || !SMTP_FROM || !SMTP_USER || !SMTP_PASSWORD) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n======================================================\n[DEV MOCK EMAIL - SMTP NOT CONFIGURED]\nTo: ${to}\nSubject: ${subject}\n${text}\n======================================================\n`);
      return;
    }
    throw new Error('Authentication email is not configured');
  }
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: process.env.NODE_ENV === 'production' && port !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD }
  });
  await transport.sendMail({ from: SMTP_FROM, to, subject, text });
}
