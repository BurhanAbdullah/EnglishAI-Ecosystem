import { config } from './config.js';

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const response = await fetch(config.mail.url, {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bearer ${config.mail.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: config.mail.from, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error(`Email provider answered ${response.status}`);
}
