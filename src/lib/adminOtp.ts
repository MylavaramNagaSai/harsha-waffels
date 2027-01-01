import crypto from "crypto";
import nodemailer from "nodemailer";

export const OTP_CHALLENGE_COOKIE = "harsha_admin_otp_challenge";
export const ADMIN_SESSION_COOKIE = "harsha_admin_session";

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || "mylavaramnagasaei@gmail.com").trim();
}

function getOtpSecret(): string {
  return process.env.OTP_SECRET || "harsha-waffles-local-otp-secret-key";
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function signValue(payload: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(payload)
    .digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function sendAdminOtpEmail(
  toEmail: string,
  otp: string
): Promise<void> {
  const user = (process.env.SMTP_USER || toEmail).trim();
  const pass = (process.env.SMTP_APP_PASSWORD || "").replace(/\s+/g, "");

  if (!pass || pass === "PASTE_YOUR_16_CHAR_GMAIL_APP_PASSWORD") {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Harsha Waffles Admin" <${user}>`,
    to: toEmail,
    subject: `${otp} is your Harsha Waffles Admin Login OTP`,
    text: `Your Harsha Waffles Admin login OTP is ${otp}. It is valid for 5 minutes.`,
    html: `
      <div style="font-family:Arial,sans-serif;background:#240701;color:#FCF9EE;padding:28px;border-radius:16px;max-width:420px;margin:0 auto;border:2px solid #FAB20A;">
        <h2 style="color:#FAB20A;margin:0 0 6px 0;text-align:center;">HARSHA WAFFLES &amp; ICE CREAMS</h2>
        <p style="color:#F632AB;font-size:12px;font-weight:bold;letter-spacing:2px;text-align:center;margin:0 0 20px 0;">ADMIN LOGIN OTP</p>
        <p style="font-size:14px;color:#FDF0C2;text-align:center;margin:0 0 18px 0;">Use the 6-digit verification code below to access your Admin Panel:</p>
        <div style="background:#320C03;border:1px solid #F5CA49;border-radius:12px;padding:16px;text-align:center;font-size:32px;font-weight:900;letter-spacing:8px;color:#FDD90C;">
          ${otp}
        </div>
        <p style="font-size:12px;color:#FDF0C2;opacity:0.75;text-align:center;margin:18px 0 0 0;">This OTP expires in 5 minutes. If you did not open /admin, you can safely ignore this email.</p>
      </div>
    `,
  });
}
