export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getAdminEmail,
  safeEqual,
  signValue,
} from "@/lib/adminOtp";

export async function GET(request: NextRequest) {
  const email = getAdminEmail();
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;

  if (!token || !token.includes(".")) {
    return NextResponse.json({ authenticated: false, email });
  }

  const [expiresRaw, storedSig] = token.split(".");
  const expiresAt = Number(expiresRaw);

  if (!expiresAt || Date.now() > expiresAt) {
    return NextResponse.json({ authenticated: false, email });
  }

  const expectedSig = signValue(`session:${email}:${expiresAt}`);
  if (!safeEqual(expectedSig, storedSig)) {
    return NextResponse.json({ authenticated: false, email });
  }

  return NextResponse.json({ authenticated: true, email });
}
