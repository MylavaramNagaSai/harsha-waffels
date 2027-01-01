import crypto from "crypto";

export const KITCHEN_COOKIE_NAME = "hw_kitchen_session";
export const KITCHEN_SESSION_TTL_SECONDS = 60 * 60 * 8; // 8-hour shift

const clean = (val?: string) => (val ?? "").trim().replace(/^["']|["']$/g, "");

function getSigningKey(): Buffer {
  const raw =
    clean(process.env.OTP_SECRET) ||
    clean(process.env.ADMIN_OTP_SECRET) ||
    clean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY) ||
    "harsha-waffles-fallback-signing-key";
  return crypto.createHash("sha256").update(raw).digest();
}

export interface KitchenSessionPayload {
  role: "kitchen";
  staffId: string;
  name: string;
  staffRole: string;
  phoneNumber?: string;
  passcodeHash: string;
  iat: number;
  exp: number;
  jti: string;
}

export function hashPasscode(passcode: string): string {
  return crypto
    .createHmac("sha256", getSigningKey())
    .update(`passcode:${passcode.trim()}`)
    .digest("hex");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signKitchenSession(
  data: Omit<KitchenSessionPayload, "role" | "iat" | "exp" | "jti">
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: KitchenSessionPayload = {
    role: "kitchen",
    ...data,
    iat: now,
    exp: now + KITCHEN_SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(16).toString("hex"),
  };

  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");

  return `${encoded}.${sig}`;
}

export function verifyKitchenSession(
  token: string | undefined
): KitchenSessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");

  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as KitchenSessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (parsed.role !== "kitchen" || !parsed.staffId || parsed.exp <= now) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control":
    "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

// In-memory brute-force protection (5 failed attempts -> 15 min lock)
const failedAttempts = new Map<string, { count: number; lockUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export function checkRateLimit(key: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry) return { allowed: true, retryAfterSec: 0 };

  if (entry.lockUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.lockUntil - now) / 1000),
    };
  }

  if (entry.lockUntil > 0 && entry.lockUntil <= now) {
    failedAttempts.delete(key);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedAttempt(key: string): number {
  const now = Date.now();
  const prev = failedAttempts.get(key) || { count: 0, lockUntil: 0 };
  const nextCount = prev.count + 1;
  const lockUntil = nextCount >= MAX_ATTEMPTS ? now + LOCK_DURATION_MS : 0;
  failedAttempts.set(key, { count: nextCount, lockUntil });
  return Math.max(0, MAX_ATTEMPTS - nextCount);
}

export function clearFailedAttempts(key: string): void {
  failedAttempts.delete(key);
}

export interface FirestoreStaffRecord {
  id: string;
  staffId: string;
  name: string;
  passcode: string;
  phoneNumber?: string;
  role: string;
  isActive: boolean;
  createdAt: number;
}

export async function fetchStaffFromFirestoreServer(
  staffId: string
): Promise<FirestoreStaffRecord | null> {
  const projectId = clean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const apiKey = clean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
  const databaseId =
    clean(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID) || "default";

  if (!projectId || !apiKey) {
    throw new Error("Missing Firebase server configuration.");
  }

  const cleanId = staffId.trim().toUpperCase();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(
    databaseId
  )}/documents/staff/${encodeURIComponent(cleanId)}?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Firestore lookup failed (${res.status}).`);
  }

  const doc = (await res.json()) as {
    fields?: Record<
      string,
      {
        stringValue?: string;
        booleanValue?: boolean;
        integerValue?: string;
        doubleValue?: number;
      }
    >;
  };

  const f = doc.fields;
  if (!f) return null;

  return {
    id: cleanId,
    staffId: f.staffId?.stringValue || cleanId,
    name: f.name?.stringValue || "Kitchen Staff",
    passcode: f.passcode?.stringValue || "",
    ...(f.phoneNumber?.stringValue
      ? { phoneNumber: f.phoneNumber.stringValue }
      : {}),
    role: f.role?.stringValue || "Kitchen Staff",
    isActive: f.isActive?.booleanValue !== false,
    createdAt: Number(
      f.createdAt?.integerValue ?? f.createdAt?.doubleValue ?? 0
    ),
  };
}
