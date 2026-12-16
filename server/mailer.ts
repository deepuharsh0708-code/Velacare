import nodemailer from 'nodemailer';

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim(),
  );
}

function createTransporter() {
  const host = process.env.SMTP_HOST?.trim() || '';
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function getFromAddress(): string {
  const explicit = process.env.SMTP_FROM?.trim();
  if (explicit) return explicit;
  return process.env.SMTP_USER?.trim() || 'no-reply@velacare.app';
}

export async function sendWelcomeAccountEmail(
  toEmail: string,
  accountLabel: string,
): Promise<{ sent: boolean; reason?: string }> {
  if (!toEmail.includes('@')) {
    return { sent: false, reason: 'No email address associated with username login.' };
  }
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      reason: 'Email delivery is waiting on SMTP settings (SMTP_HOST, SMTP_USER, SMTP_PASS) in Settings > Secrets.',
    };
  }

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: getFromAddress(),
      to: toEmail,
      subject: 'Welcome to VelaCare — Your Account Was Created',
      text: [
        'Hello,',
        '',
        `Your VelaCare account (${accountLabel}) has been created.`,
        'You can now use Medicine Explainer, talk with VelaCare Bot (VC Bo), track checkup reports, set daily medicine reminders, and save your Care Team contacts.',
        '',
        'Stay healthy,',
        'VelaCare Health Companion',
      ].join('\n'),
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : 'Unable to send welcome email.',
    };
  }
}

export async function sendPasswordResetCodeEmail(
  toEmail: string,
  verificationCode: string,
): Promise<void> {
  if (!isSmtpConfigured()) {
    throw new Error(
      'Email verification service is not configured on the server yet. Add SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings > Secrets to receive verification codes by email.',
    );
  }
  const transporter = createTransporter();
  await transporter.sendMail({
    from: getFromAddress(),
    to: toEmail,
    subject: 'VelaCare Password Reset Verification Code',
    text: [
      'Hello,',
      '',
      `Your 6-digit VelaCare password reset verification code is: ${verificationCode}`,
      '',
      'This code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.',
      '',
      'VelaCare Health Companion',
    ].join('\n'),
  });
}
