export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getAdminEmail,
  OTP_CHALLENGE_COOKIE,
  safeEqual,
  signValue,
} from "@/lib/adminOtp";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { otp?: string };
    const cleanOtp = String(body.otp || "").replace(/\D/g, "");

    if (cleanOtp.length !== 6) {
      return NextResponse.json(
        { ok: false, error: "Please enter the 6-digit OTP sent to your email." },
        { status: 400 }
      );
    }

    const challenge = request.cookies.get(OTP_CHALLENGE_COOKIE)?.value;
    if (!challenge || !challenge.includes(".")) {
      return NextResponse.json(
        { ok: false, error: "OTP expired or not requested. Click Resend OTP." },
        { status: 400 }
      );
    }

    const [expiresRaw, storedSig] = challenge.split(".");
    const expiresAt = Number(expiresRaw);

    if (!expiresAt || Date.now() > expiresAt) {
      return NextResponse.json(
        { ok: false, error: "OTP has expired. Click Resend OTP for a fresh code." },
        { status: 400 }
      );
    }

    const email = getAdminEmail();
    const expectedSig = signValue(`otp:${email}:${cleanOtp}:${expiresAt}`);

    if (!safeEqual(expectedSig, storedSig)) {
      return NextResponse.json(
        { ok: false, error: "Invalid OTP. Please check your email and try again." },
        { status: 401 }
      );
    }

    // Valid OTP -> issue 24-hour signed HttpOnly session cookie
    const sessionExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
    const sessionSig = signValue(`session:${email}:${sessionExpiresAt}`);

    const response = NextResponse.json({ ok: true, email });
    response.cookies.set(
      ADMIN_SESSION_COOKIE,
      `${sessionExpiresAt}.${sessionSig}`,
      {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 24 * 60 * 60,
      }
    );
    response.cookies.delete(OTP_CHALLENGE_COOKIE);

    return response;
  } catch (err) {
    console.error("Verify OTP error:", err);
    return NextResponse.json(
      { ok: false, error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
