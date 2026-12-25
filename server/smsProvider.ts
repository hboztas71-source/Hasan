import type { SmsStatus } from '../src/shared/types.ts';

export class SmsNotConfiguredError extends Error {
  constructor(message = 'SMS sağlayıcısı henüz yapılandırılmamış. Lütfen sunucu ortam değişkenlerini (SMS_PROVIDER / Twilio veya Netgsm) tanımlayın.') {
    super(message);
    this.name = 'SmsNotConfiguredError';
  }
}

export function getSmsStatus(): SmsStatus {
  const provider = (process.env.SMS_PROVIDER ?? '').trim().toLowerCase();

  if (provider === 'twilio') {
    const sid = (process.env.TWILIO_ACCOUNT_SID ?? '').trim();
    const token = (process.env.TWILIO_AUTH_TOKEN ?? '').trim();
    const from = (process.env.TWILIO_FROM_NUMBER ?? '').trim();
    const configured = Boolean(sid && token && from);
    return {
      configured,
      provider: 'Twilio SMS',
      missingMessage: configured
        ? undefined
        : 'Twilio SMS için TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN ve TWILIO_FROM_NUMBER değişkenlerini ayarlayın.',
    };
  }

  if (provider === 'netgsm') {
    const usercode = (process.env.NETGSM_USERCODE ?? '').trim();
    const password = (process.env.NETGSM_PASSWORD ?? '').trim();
    const msgheader = (process.env.NETGSM_MSGHEADER ?? '').trim();
    const configured = Boolean(usercode && password && msgheader);
    return {
      configured,
      provider: 'Netgsm SMS',
      missingMessage: configured
        ? undefined
        : 'Netgsm SMS için NETGSM_USERCODE, NETGSM_PASSWORD ve NETGSM_MSGHEADER değişkenlerini ayarlayın.',
    };
  }

  return {
    configured: false,
    provider: 'Yapılandırılmadı',
    missingMessage:
      'Gerçek SMS gönderimi için sunucuda SMS_PROVIDER (twilio veya netgsm) ve ilgili API anahtarları tanımlanmalıdır.',
  };
}

/**
 * Sends a real SMS via configured server-side provider (Twilio or Netgsm).
 * Throws SmsNotConfiguredError when no provider secrets are configured — NEVER fakes SMS delivery.
 */
export async function sendVerificationSms(phoneE164: string, code: string): Promise<{ provider: string }> {
  const status = getSmsStatus();
  if (!status.configured) {
    throw new SmsNotConfiguredError(status.missingMessage);
  }

  const provider = (process.env.SMS_PROVIDER ?? '').trim().toLowerCase();
  const bodyText = `BARONBET dogrulama kodunuz: ${code}. Bu kodu kimseyle paylasmayin. (5 dk gecerlidir)`;

  if (provider === 'twilio') {
    const sid = (process.env.TWILIO_ACCOUNT_SID ?? '').trim();
    const token = (process.env.TWILIO_AUTH_TOKEN ?? '').trim();
    const from = (process.env.TWILIO_FROM_NUMBER ?? '').trim();
    const basicAuth = Buffer.from(`${sid}:${token}`).toString('base64');

    const form = new URLSearchParams({
      To: phoneE164,
      From: from,
      Body: bodyText,
    });

    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    if (!resp.ok) {
      throw new Error(`Twilio SMS gönderimi başarısız oldu (HTTP ${resp.status}).`);
    }
    return { provider: 'Twilio SMS' };
  }

  if (provider === 'netgsm') {
    const usercode = (process.env.NETGSM_USERCODE ?? '').trim();
    const password = (process.env.NETGSM_PASSWORD ?? '').trim();
    const msgheader = (process.env.NETGSM_MSGHEADER ?? '').trim();
    const gsmno = phoneE164.replace(/^\+/, '');

    const resp = await fetch('https://api.netgsm.com.tr/sms/send/get/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        usercode,
        password,
        gsmno,
        message: bodyText,
        msgheader,
      }).toString(),
    });

    const rawText = (await resp.text()).trim();
    if (!resp.ok || !rawText.startsWith('00')) {
      throw new Error('Netgsm SMS gönderimi başarısız oldu.');
    }
    return { provider: 'Netgsm SMS' };
  }

  throw new SmsNotConfiguredError();
}
