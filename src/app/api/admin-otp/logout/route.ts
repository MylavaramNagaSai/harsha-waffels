export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, OTP_CHALLENGE_COOKIE } from "@/lib/adminOtp";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(ADMIN_SESSION_COOKIE);
  response.cookies.delete(OTP_CHALLENGE_COOKIE);
  return response;
}
