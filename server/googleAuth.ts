import crypto from 'node:crypto';
import type { GoogleAuthStatus, UserRole } from '../src/shared/types.ts';

export const ONE_TIME_WELCOME_CHIPS = 50;

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailLower: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

export function getGoogleAuthStatus(): GoogleAuthStatus {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  return {
    configured: clientId.length > 0,
    clientId: clientId || null,
  };
}

function safeEqualString(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function validateGoogleTokenPayload(
  payload: Record<string, unknown>,
  expectedClientId: string,
  nowMs: number = Date.now()
): { ok: true; identity: VerifiedGoogleIdentity } | { ok: false; error: string } {
  const cleanExpected = expectedClientId.trim();
  if (!cleanExpected) {
    return { ok: false, error: 'Google OAuth yapılandırılmamış.' };
  }

  const aud = typeof payload.aud === 'string' ? payload.aud.trim() : '';
  if (!aud || !safeEqualString(aud, cleanExpected)) {
    return { ok: false, error: 'Google oturum belirteci bu uygulama için geçerli değil.' };
  }

  const iss = typeof payload.iss === 'string' ? payload.iss.trim() : '';
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') {
    return { ok: false, error: 'Geçersiz Google belirteç sağlayıcısı.' };
  }

  const expSec = Number(payload.exp);
  if (!Number.isFinite(expSec) || expSec * 1000 <= nowMs) {
    return { ok: false, error: 'Google oturum belirtecinin süresi dolmuş.' };
  }

  const emailVerified =
    payload.email_verified === true || payload.email_verified === 'true';
  if (!emailVerified) {
    return { ok: false, error: 'Google hesabınızın e-posta adresi doğrulanmamış.' };
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  if (!sub || sub.length < 4 || !email || !email.includes('@')) {
    return { ok: false, error: 'Google hesap bilgileri eksik.' };
  }

  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  const rawPicture = typeof payload.picture === 'string' ? payload.picture.trim() : '';
  const picture =
    rawPicture && /^https:\/\//i.test(rawPicture) && rawPicture.length <= 500
      ? rawPicture
      : null;

  return {
    ok: true,
    identity: {
      sub,
      email,
      emailLower: email.toLowerCase(),
      emailVerified: true,
      name: rawName || email.split('@')[0] || 'Oyuncu',
      picture,
    },
  };
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string
): Promise<{ ok: true; identity: VerifiedGoogleIdentity } | { ok: false; error: string }> {
  const cleanToken = idToken.trim();
  if (!cleanToken || cleanToken.length < 20 || cleanToken.length > 4096) {
    return { ok: false, error: 'Geçersiz Google kimlik doğrulama verisi.' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL('https://oauth2.googleapis.com/tokeninfo');
    url.searchParams.set('id_token', cleanToken);
    const res = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, error: 'Google kimlik doğrulaması başarısız oldu.' };
    }
    const payload = (await res.json()) as Record<string, unknown>;
    return validateGoogleTokenPayload(payload, expectedClientId);
  } catch {
    return { ok: false, error: 'Google doğrulama servisine ulaşılamadı.' };
  } finally {
    clearTimeout(timeout);
  }
}

export function deriveSafeUsername(
  name: string,
  email: string,
  existingUsernamesLower: Set<string>
): string {
  const source = (name || email.split('@')[0] || 'Oyuncu').trim();
  const ascii = source
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/[^a-zA-Z0-9_]+/g, '')
    .slice(0, 18);

  const base = ascii.length >= 3 ? ascii : `Oyuncu${ascii}`.slice(0, 18);
  if (!existingUsernamesLower.has(base.toLowerCase())) {
    return base;
  }
  for (let i = 1; i <= 9999; i += 1) {
    const suffix = String(i);
    const candidate = `${base.slice(0, 24 - suffix.length)}${suffix}`;
    if (!existingUsernamesLower.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return `Oyuncu${crypto.randomInt(100000, 999999)}`;
}

export function shouldGrantOneTimeWelcomeBonus(
  user: { id: string; welcomeBonusGranted?: boolean },
  existingTransactions: Array<{ userId: string; type: string }>
): boolean {
  if (user.welcomeBonusGranted) return false;
  return !existingTransactions.some((t) => t.userId === user.id && t.type === 'welcome');
}

export function isSafeSellerRoleToggle(
  actorId: string,
  targetId: string,
  targetRole: UserRole,
  nextRole: string
): { ok: true; role: 'user' | 'seller' } | { ok: false; error: string; status: number } {
  if (nextRole !== 'user' && nextRole !== 'seller') {
    return { ok: false, error: 'Geçersiz yetki türü. Yalnızca üye veya satıcı atanabilir.', status: 400 };
  }
  if (actorId === targetId) {
    return { ok: false, error: 'Kendi yönetici yetkinizi değiştiremezsiniz.', status: 400 };
  }
  if (targetRole === 'admin') {
    return { ok: false, error: 'Korumalı yönetici hesabının yetkisi değiştirilemez.', status: 403 };
  }
  return { ok: true, role: nextRole };
}
