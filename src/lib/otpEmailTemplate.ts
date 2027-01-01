import fs from "fs";
import path from "path";

export interface EmailAttachment {
  filename: string;
  path: string;
  cid: string;
}

export interface AdminOtpEmailOutput {
  html: string;
  text: string;
  attachments: EmailAttachment[];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getLogoConfig(): {
  logoSrc: string | null;
  attachments: EmailAttachment[];
} {
  const localLogoPath = path.join(process.cwd(), "public", "images", "logo.png");
  if (fs.existsSync(localLogoPath)) {
    return {
      logoSrc: "cid:harsha-waffles-logo",
      attachments: [
        {
          filename: "harsha-waffles-logo.png",
          path: localLogoPath,
          cid: "harsha-waffles-logo",
        },
      ],
    };
  }

  const host = (
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    ""
  ).trim();

  if (host) {
    return {
      logoSrc: `https://${host.replace(/^https?:\/\//, "")}/images/logo.png`,
      attachments: [],
    };
  }

  return { logoSrc: null, attachments: [] };
}

export function buildAdminOtpEmail(params: {
  otp: string;
  adminEmail?: string;
}): AdminOtpEmailOutput {
  const cleanOtp = params.otp.replace(/\D/g, "").slice(0, 6);
  const digits = cleanOtp.split("");
  const adminEmail = (params.adminEmail || "Registered Admin").trim();
  const portfolioUrl = "https://www.mylavaramsai.me/";
  const year = new Date().getFullYear();

  const generatedAtIST = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());

  const { logoSrc, attachments } = getLogoConfig();

  const digitCellsHtml = digits
    .map(
      (d) => `
      <td align="center" valign="middle" style="padding:0 4px;">
        <div style="width:44px;height:54px;line-height:54px;background-color:#140300;border:2px solid #FAB20A;border-radius:12px;font-family:'Courier New',Courier,monospace;font-size:26px;font-weight:900;color:#FFE033;text-align:center;">
          ${escapeHtml(d)}
        </div>
      </td>`
    )
    .join("");

  const logoBlockHtml = logoSrc
    ? `<img src="${logoSrc}" alt="Harsha Waffles & Ice Creams" width="76" height="76" style="display:block;width:76px;height:76px;border-radius:50%;border:3px solid #FAB20A;background-color:#240701;object-fit:cover;margin:0 auto;" />`
    : `<div style="width:76px;height:76px;line-height:76px;border-radius:50%;border:3px solid #FAB20A;background-color:#240701;color:#FDD90C;font-family:Arial,sans-serif;font-size:26px;font-weight:900;text-align:center;margin:0 auto;">HW</div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Harsha Waffles Admin Login OTP</title>
</head>
<body style="margin:0;padding:0;background-color:#140300;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#FCF9EE;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#140300;width:100%;padding:32px 14px;">
    <tr>
      <td align="center">
        <!-- Main Branded Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#2A0901;border:2px solid #FAB20A;border-radius:24px;overflow:hidden;">
          <!-- Top Accent Bar -->
          <tr>
            <td style="height:5px;background:linear-gradient(90deg,#F632AB 0%,#FDD90C 50%,#FAB20A 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Header & Logo -->
          <tr>
            <td align="center" style="padding:32px 28px 18px 28px;">
              ${logoBlockHtml}

              <div style="margin-top:16px;">
                <span style="display:inline-block;padding:5px 14px;border-radius:999px;background-color:#4A0D2B;border:1px solid #F632AB;color:#FF9BD9;font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;">
                  Secure Admin Access
                </span>
              </div>

              <h1 style="margin:14px 0 4px 0;font-size:22px;font-weight:900;letter-spacing:0.6px;color:#FDD90C;">
                HARSHA WAFFLES &amp; ICE CREAMS
              </h1>
              <p style="margin:0;font-size:13px;font-weight:600;color:#FDF0C2;opacity:0.85;">
                Admin Control Panel One-Time Verification
              </p>
            </td>
          </tr>

          <!-- OTP Box Section -->
          <tr>
            <td align="center" style="padding:8px 28px 24px 28px;">
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#FDF0C2;">
                Enter the <strong style="color:#FDD90C;">6-digit verification code</strong> below to unlock your Admin Control Board:
              </p>

              <!-- 6 Individual OTP Digit Boxes (Matches /admin Screen) -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
                <tr>
                  ${digitCellsHtml}
                </tr>
              </table>

              <!-- Easy Copy Reference -->
              <div style="margin-top:14px;">
                <span style="display:inline-block;padding:6px 14px;border-radius:10px;background-color:#180400;border:1px solid #7E2107;font-family:'Courier New',Courier,monospace;font-size:13px;font-weight:700;color:#FAE383;letter-spacing:2px;">
                  OTP: ${escapeHtml(cleanOtp)}
                </span>
              </div>

              <p style="margin:12px 0 0 0;font-size:12px;font-weight:700;color:#FF9BD9;">
                Expires in 5 minutes &bull; Single-use security code
              </p>
            </td>
          </tr>

          <!-- Structured Login Details Card -->
          <tr>
            <td style="padding:0 28px 22px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#1A0400;border:1px solid #7E2107;border-radius:16px;">
                <tr>
                  <td colspan="2" style="padding:12px 16px;border-bottom:1px solid #4A1204;font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#FAB20A;">
                    Verification Details
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 16px 6px 16px;font-size:12px;color:#FDF0C2;opacity:0.75;width:38%;">Portal</td>
                  <td style="padding:10px 16px 6px 16px;font-size:12px;font-weight:700;color:#FCF9EE;text-align:right;">Harsha Admin Control (/admin)</td>
                </tr>
                <tr>
                  <td style="padding:6px 16px;font-size:12px;color:#FDF0C2;opacity:0.75;">Admin Account</td>
                  <td style="padding:6px 16px;font-size:12px;font-weight:700;color:#FDD90C;text-align:right;">${escapeHtml(adminEmail)}</td>
                </tr>
                <tr>
                  <td style="padding:6px 16px;font-size:12px;color:#FDF0C2;opacity:0.75;">Requested At</td>
                  <td style="padding:6px 16px;font-size:12px;font-weight:700;color:#FCF9EE;text-align:right;">${escapeHtml(generatedAtIST)} IST</td>
                </tr>
                <tr>
                  <td style="padding:6px 16px;font-size:12px;color:#FDF0C2;opacity:0.75;">Code Validity</td>
                  <td style="padding:6px 16px;font-size:12px;font-weight:700;color:#FF9BD9;text-align:right;">5 Minutes</td>
                </tr>
                <tr>
                  <td style="padding:6px 16px 12px 16px;font-size:12px;color:#FDF0C2;opacity:0.75;">Session Protection</td>
                  <td style="padding:6px 16px 12px 16px;font-size:12px;font-weight:700;color:#6EE7B7;text-align:right;">Strict HttpOnly &bull; 15m Auto-Lock</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Security Alert Notice -->
          <tr>
            <td style="padding:0 28px 26px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#3A080E;border:1px solid #D10D1F;border-radius:14px;">
                <tr>
                  <td style="padding:12px 15px;font-size:12px;line-height:1.55;color:#FDE2E4;">
                    <strong style="color:#FDA4AF;">Security Notice:</strong> Never share this OTP with anyone. If you did not open the Harsha Admin login screen, you can safely ignore this email — your dashboard remains locked.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Consistent Developer Credit & Copyright Footer -->
          <tr>
            <td align="center" style="padding:22px 28px 28px 28px;background-color:#1D0500;border-top:1px solid #5E1705;">
              <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#FDF0C2;opacity:0.55;">
                Designed &amp; Developed By
              </p>
              <p style="margin:6px 0 6px 0;font-size:16px;font-weight:900;letter-spacing:0.4px;">
                <a href="${portfolioUrl}" target="_blank" rel="noreferrer" style="color:#FDD90C;text-decoration:none;">
                  Mylavaram Naga Sai
                </a>
              </p>
              <p style="margin:0 0 16px 0;font-size:12px;font-weight:700;">
                <a href="${portfolioUrl}" target="_blank" rel="noreferrer" style="display:inline-block;padding:6px 14px;border-radius:999px;background-color:#2A0901;border:1px solid #FAB20A;color:#FAE383;text-decoration:none;">
                  ${portfolioUrl}
                </a>
              </p>

              <p style="margin:0;font-size:11px;line-height:1.6;color:#FDF0C2;opacity:0.65;">
                &copy; ${year} Harsha Waffles &amp; Ice Creams. All rights reserved.<br />
                System &amp; Web Platform engineered by Mylavaram Naga Sai.<br />
                This is an automated security email. Please do not reply.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    "HARSHA WAFFLES & ICE CREAMS — SECURE ADMIN ACCESS",
    "==================================================",
    "",
    `Your 6-digit Admin Login OTP: ${cleanOtp}`,
    "Valid for: 5 minutes (single-use code)",
    "",
    "Verification Details:",
    `- Portal: Harsha Admin Control (/admin)`,
    `- Admin Account: ${adminEmail}`,
    `- Requested At: ${generatedAtIST} IST`,
    `- Session Protection: Strict HttpOnly Cookie • 15-Min Auto-Lock`,
    "",
    "Security Notice: Never share this OTP with anyone. If you did not request this login, safely ignore this email.",
    "",
    "--------------------------------------------------",
    "Designed & Developed By: Mylavaram Naga Sai",
    `Portfolio: ${portfolioUrl}`,
    `© ${year} Harsha Waffles & Ice Creams. All rights reserved.`,
  ].join("\n");

  return { html, text, attachments };
}
