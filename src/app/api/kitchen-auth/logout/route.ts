import { NextResponse } from "next/server";
import { KITCHEN_COOKIE_NAME, NO_STORE_HEADERS } from "@/lib/sessionCrypto";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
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
