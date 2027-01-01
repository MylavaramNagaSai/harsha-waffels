import { NextRequest, NextResponse } from "next/server";
import {
  fetchStaffFromFirestoreServer,
  hashPasscode,
  KITCHEN_COOKIE_NAME,
  NO_STORE_HEADERS,
  timingSafeEqualStr,
  verifyKitchenSession,
} from "@/lib/sessionCrypto";

export const dynamic = "force-dynamic";

function clearAndReject() {
  const res = NextResponse.json(
    { authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  res.cookies.set(KITCHEN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
  return res;
}

export async function GET(req: NextRequest) {
  const raw = req.cookies.get(KITCHEN_COOKIE_NAME)?.value;
  const session = verifyKitchenSession(raw);
  if (!session) {
    return clearAndReject();
  }

  try {
    // Live check: if Admin disabled this Staff ID or changed passcode, revoke immediately
    const record = await fetchStaffFromFirestoreServer(session.staffId);
    if (!record || !record.isActive) {
      return clearAndReject();
    }

    const liveHash = hashPasscode(record.passcode);
    if (!timingSafeEqualStr(liveHash, session.passcodeHash)) {
      return clearAndReject();
    }

    return NextResponse.json(
      {
        authenticated: true,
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
  } catch (err) {
    console.error("Kitchen session check failed:", err);
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}
