import crypto from 'node:crypto';

const PIN_REGEX = /^\d{4}$/;

let warnedDefaultPepper = false;

function getPepper(): string {
  const envPepper = process.env.PIN_HMAC_PEPPER;
  if (envPepper && envPepper.length >= 16) {
    return envPepper;
  }
  if (!warnedDefaultPepper) {
    warnedDefaultPepper = true;
    console.warn(
      '[security] PIN_HMAC_PEPPER is missing or short; using dev fallback pepper. Set a 32+ char secret in production.'
    );
  }
  return 'dev-script-guild-pepper-do-not-use-in-prod-2026';
}

export function isValidPin(pin: unknown): pin is string {
  return typeof pin === 'string' && PIN_REGEX.test(pin);
}

export function deriveUidFromPin(pin: string): string {
  if (!isValidPin(pin)) {
    throw new Error('INVALID_PIN');
  }
  const hmac = crypto.createHmac('sha256', getPepper()).update(`pin:${pin}`).digest('hex');
  return hmac.slice(0, 32);
}

export function signSessionToken(uid: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30; // 30 days
  const payload = `${uid}.${exp}`;
  const sig = crypto.createHmac('sha256', getPepper()).update(payload).digest('hex').slice(0, 32);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [uid, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!uid || !Number.isFinite(exp) || Date.now() > exp) return null;

  const expected = crypto
    .createHmac('sha256', getPepper())
    .update(`${uid}.${expStr}`)
    .digest('hex')
    .slice(0, 32);

  try {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return null;
    return crypto.timingSafeEqual(a, b) ? uid : null;
  } catch {
    return null;
  }
}
