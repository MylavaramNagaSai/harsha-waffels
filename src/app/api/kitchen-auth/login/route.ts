import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  clearFailedAttempts,
  fetchStaffFromFirestoreServer,
  hashPasscode,
  KITCHEN_COOKIE_NAME,
  KITCHEN_SESSION_TTL_SECONDS,
  NO_STORE_HEADERS,
  recordFailedAttempt,
  signKitchenSession,
  timingSafeEqualStr,
} from "@/lib/sessionCrypto";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const body = (await req.json()) as { staffId?: string; passcode?: string };

    const cleanId = (body.staffId || "").trim().toUpperCase();
    const cleanPass = (body.passcode || "").trim();

    if (!cleanId || !cleanPass) {
      return NextResponse.json(
        { ok: false, error: "Enter both your Staff ID and Passcode." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rateKey = `kitchen:${ip}:${cleanId}`;
    const limit = checkRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Too many failed attempts. Locked for ${Math.ceil(
            limit.retryAfterSec / 60
          )} minute(s).`,
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const record = await fetchStaffFromFirestoreServer(cleanId);
    if (!record) {
      recordFailedAttempt(rateKey);
      return NextResponse.json(
        { ok: false, error: "Invalid Staff ID or Passcode." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (!record.isActive) {
      return NextResponse.json(
        { ok: false, error: "This Staff ID has been disabled by Admin." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (!timingSafeEqualStr(record.passcode, cleanPass)) {
      const remaining = recordFailedAttempt(rateKey);
      return NextResponse.json(
        {
          ok: false,
          error:
            remaining > 0
              ? `Incorrect passcode. ${remaining} attempt(s) remaining.`
              : "Too many failed attempts. Account locked for 15 minutes.",
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    clearFailedAttempts(rateKey);

    const token = signKitchenSession({
      staffId: record.staffId,
      name: record.name,
      staffRole: record.role,
      phoneNumber: record.phoneNumber,
      passcodeHash: hashPasscode(record.passcode),
    });

    const response = NextResponse.json(
      {
        ok: true,
        staff: {
          id: record.id,
          staffId: record.staffId,
          name: record.name,
          role: record.role,
          phoneNumber: record.phoneNumber,
          isActive: record.isActive,
          createdAt: record.createdAt,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );

    response.cookies.set(KITCHEN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: KITCHEN_SESSION_TTL_SECONDS,
    });

    return response;
  } catch (err) {
    console.error("Kitchen login error:", err);
    return NextResponse.json(
      { ok: false, error: "Could not verify Staff ID. Please try again." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
