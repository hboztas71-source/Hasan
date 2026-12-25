import type { EmailStatus } from '../src/shared/types.ts';

export class EmailNotConfiguredError extends Error {
  public readonly statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'EmailNotConfiguredError';
  }
}

export class EmailDeliveryError extends Error {
  public readonly statusCode = 502;
  constructor(message: string) {
    super(message);
    this.name = 'EmailDeliveryError';
  }
}

export type EmailOtpPurpose = 'register' | 'password_reset';

export function getEmailStatus(): EmailStatus {
  const providerRaw = (process.env.EMAIL_PROVIDER ?? '').trim().toLowerCase();
  const from = (process.env.EMAIL_FROM ?? '').trim();
  const resendKey = (process.env.RESEND_API_KEY ?? '').trim();
  const brevoKey = (process.env.BREVO_API_KEY ?? '').trim();

  if (providerRaw === 'resend' || (!providerRaw && resendKey)) {
    const ok = Boolean(resendKey && from);
    return {
      configured: ok,
      provider: 'resend',
      fromConfigured: Boolean(from),
      missingMessage: ok
        ? undefined
        : 'Resend e-posta servisi eksik yapılandırılmış (RESEND_API_KEY ve EMAIL_FROM gerekli).',
    };
  }

  if (providerRaw === 'brevo' || (!providerRaw && brevoKey)) {
    const ok = Boolean(brevoKey && from);
    return {
      configured: ok,
      provider: 'brevo',
      fromConfigured: Boolean(from),
      missingMessage: ok
        ? undefined
        : 'Brevo e-posta servisi eksik yapılandırılmış (BREVO_API_KEY ve EMAIL_FROM gerekli).',
    };
  }

  return {
    configured: false,
    provider: providerRaw || 'none',
    fromConfigured: Boolean(from),
    missingMessage:
      'Ücretsiz e-posta doğrulama servisi henüz yapılandırılmadı. Vercel/ortam ayarlarına EMAIL_PROVIDER ("resend" veya "brevo"), API anahtarı ve EMAIL_FROM ekleyin.',
  };
}

function buildOtpHtml(code: string, purpose: EmailOtpPurpose): { subject: string; html: string; text: string } {
  const isReset = purpose === 'password_reset';
  const title = isReset ? 'Şifre Sıfırlama Kodu' : 'E-posta Doğrulama Kodu';
  const subject = isReset
    ? `BARONBET Slot — Şifre Sıfırlama Kodun: ${code}`
    : `BARONBET Slot — Doğrulama Kodun: ${code}`;
  const intro = isReset
    ? 'Hesabının şifresini sıfırlamak için aşağıdaki 6 haneli tek kullanımlık kodu gir.'
    : 'BARONBET Slot üyeliğini etkinleştirmek, 50 TL hoş geldin bonusunu açmak ve hem eğlen hem kazan demek için aşağıdaki 6 haneli kodu gir.';
  const text = `${title}\n\n${intro}\n\nKod: ${code}\n\nBu kod 10 dakika geçerlidir ve yalnızca bir kez kullanılabilir. Bu işlemi sen yapmadıysan bu e-postayı görmezden gel.`;
  const html = `
<!doctype html>
<html lang="tr">
<body style="margin:0;padding:24px;background:#0a0e1a;font-family:system-ui,-apple-system,sans-serif;color:#f8fafc;">
  <div style="max-width:460px;margin:0 auto;background:#111827;border:1px solid rgba(245,197,66,0.35);border-radius:16px;padding:28px;">
    <div style="font-size:13px;letter-spacing:0.18em;text-transform:uppercase;color:#f5c542;font-weight:700;margin-bottom:8px;">BARONBET SLOT</div>
    <h1 style="margin:0 0 12px;font-size:20px;color:#ffffff;">${title}</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#cbd5e1;">${intro}</p>
    <div style="background:#0a0e1a;border:1px dashed #f5c542;border-radius:12px;padding:16px;text-align:center;font-size:32px;font-weight:800;letter-spacing:0.35em;color:#f5c542;margin-bottom:20px;">
      ${code}
    </div>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;">Bu kod <strong>10 dakika</strong> geçerlidir ve yalnızca bir kez kullanılabilir. İşlemi sen yapmadıysan dikkate alma.</p>
  </div>
</body>
</html>`.trim();
  return { subject, html, text };
}

export async function sendEmailOtp(
  toEmail: string,
  code: string,
  purpose: EmailOtpPurpose
): Promise<{ provider: string; messageId?: string }> {
  const status = getEmailStatus();
  if (!status.configured) {
    throw new EmailNotConfiguredError(
      status.missingMessage ?? 'E-posta gönderim servisi yapılandırılmadı.'
    );
  }

  const from = (process.env.EMAIL_FROM ?? '').trim();
  const { subject, html, text } = buildOtpHtml(code, purpose);

  if (status.provider === 'resend') {
    const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new EmailDeliveryError(
        `E-posta gönderimi başarısız oldu (Resend HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ''}).`
      );
    }
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { provider: 'resend', messageId: data.id };
  }

  if (status.provider === 'brevo') {
    const apiKey = (process.env.BREVO_API_KEY ?? '').trim();
    const senderMatch = from.match(/^([^<]+)<([^>]+)>$/);
    const sender = senderMatch
      ? { name: senderMatch[1].trim(), email: senderMatch[2].trim() }
      : { name: 'BARONBET Slot', email: from };
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: toEmail }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new EmailDeliveryError(
        `E-posta gönderimi başarısız oldu (Brevo HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ''}).`
      );
    }
    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { provider: 'brevo', messageId: data.messageId };
  }

  throw new EmailNotConfiguredError(
    status.missingMessage ?? 'Desteklenmeyen e-posta sağlayıcısı.'
  );
}
