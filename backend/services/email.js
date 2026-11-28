const EMAIL_API_URL = 'https://api.resend.com/emails';

export async function sendPasswordResetEmail({ to, link }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!apiKey || !from) {
    const error = new Error('Password reset email is not configured. Set RESEND_API_KEY and MAIL_FROM.');
    error.status = 503;
    throw error;
  }

  const response = await fetch(EMAIL_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: 'Reset your SupportDesk password',
      text: `Use this link to reset your SupportDesk password. It expires in 30 minutes:\n\n${link}`
    }),
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    const error = new Error('Password reset email could not be delivered.');
    error.status = 502;
    throw error;
  }
}
