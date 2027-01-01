export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import {
  generateOtpCode,
  getAdminEmail,
  OTP_CHALLENGE_COOKIE,
  sendAdminOtpEmail,
  signValue,
} from "@/lib/adminOtp";

export async function POST() {
  const email = getAdminEmail();
  const otp = generateOtpCode();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
  const signature = signValue(`otp:${email}:${otp}:${expiresAt}`);

  try {
    await sendAdminOtpEmail(email, otp);

    const response = NextResponse.json({ ok: true, email });
    response.cookies.set(OTP_CHALLENGE_COOKIE, `${expiresAt}.${signature}`, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 300,
    });
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Email send failed";
    if (message === "SMTP_NOT_CONFIGURED") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Gmail App Password is not set yet. Add your 16-character Gmail App Password to SMTP_APP_PASSWORD in .env.local and restart npm run dev.",
        },
        { status: 500 }
      );
    }
    console.error("Admin OTP email error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Could not send OTP email. Verify your Gmail App Password in .env.local.",
      },
      { status: 500 }
    );
  }
}
