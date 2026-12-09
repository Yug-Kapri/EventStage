import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {db} from './db.ts';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ConfirmationEmailParams {
  registrationId: string;
  registrationCode: string;
  recipientEmail: string;
  participantName: string;
  eventName: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  mode: string;
  ticketCategoryName: string;
  organizerName: string;
  contactEmail: string;
  ticketUrl: string;
}

export async function sendRegistrationConfirmationEmail(
  params: ConfirmationEmailParams
): Promise<{deliveryMode: 'smtp' | 'sandbox'; status: string; emailLogId: string}> {
  const subject = `Registration Confirmed: ${params.eventName} (${params.registrationCode})`;
  const bodyHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; color: #0F172A; border: 1px solid #E2E8F0; border-radius: 8px;">
      <p style="font-size: 12px; color: #64748B; margin: 0 0 8px;">${escapeHtml(params.organizerName)}</p>
      <h1 style="font-size: 22px; margin: 0 0 16px; color: #0F172A;">You're registered for ${escapeHtml(params.eventName)}</h1>
      <p style="font-size: 15px; line-height: 1.6; margin: 0 0 16px;">Hi ${escapeHtml(params.participantName)}, your free pass has been confirmed. Present your registration ID or QR ticket at check-in.</p>
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 16px; margin-bottom: 20px;">
        <p style="margin: 0 0 6px; font-size: 13px;"><strong>Registration ID:</strong> ${escapeHtml(params.registrationCode)}</p>
        <p style="margin: 0 0 6px; font-size: 13px;"><strong>Ticket Category:</strong> ${escapeHtml(params.ticketCategoryName)} (Free)</p>
        <p style="margin: 0 0 6px; font-size: 13px;"><strong>Date &amp; Time:</strong> ${escapeHtml(params.eventDate)} · ${escapeHtml(params.startTime)} – ${escapeHtml(params.endTime)}</p>
        <p style="margin: 0; font-size: 13px;"><strong>Location (${escapeHtml(params.mode)}):</strong> ${escapeHtml(params.venue)}</p>
      </div>
      <p style="margin: 0 0 16px;">
        <a href="${escapeHtml(params.ticketUrl)}" style="display: inline-block; background: #1E40AF; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 14px; font-weight: 600;">View QR Ticket Pass</a>
      </p>
      <p style="font-size: 12px; color: #64748B; margin: 0;">Questions? Contact the organizer at ${escapeHtml(params.contactEmail)}.</p>
    </div>
  `.trim();

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpFrom = process.env.SMTP_FROM?.trim() || 'EventStage <noreply@eventstage.local>';

  let deliveryMode: 'smtp' | 'sandbox' = 'sandbox';
  let status = 'Delivered to Sandbox Outbox';

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {user: smtpUser, pass: smtpPass},
      });
      await transporter.sendMail({
        from: smtpFrom,
        to: params.recipientEmail,
        subject,
        html: bodyHtml,
      });
      deliveryMode = 'smtp';
      status = 'Sent via SMTP';
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SMTP delivery failed';
      deliveryMode = 'sandbox';
      status = `Fallback Sandbox (${message})`;
    }
  } else {
    // Use Nodemailer jsonTransport in sandbox mode so the exact MIME payload is compiled cleanly
    const sandboxTransport = nodemailer.createTransport({jsonTransport: true});
    await sandboxTransport.sendMail({
      from: smtpFrom,
      to: params.recipientEmail,
      subject,
      html: bodyHtml,
    });
  }

  const emailLogId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO email_logs (id, registration_id, recipient_email, subject, body_html, delivery_mode, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    emailLogId,
    params.registrationId,
    params.recipientEmail,
    subject,
    bodyHtml,
    deliveryMode,
    status,
    new Date().toISOString()
  );

  return {deliveryMode, status, emailLogId};
}
