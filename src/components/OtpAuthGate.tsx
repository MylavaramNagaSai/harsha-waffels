"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChefHat,
  Lock,
  IdCard,
  Loader2,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { KitchenStaff } from "@/types";

const LEGACY_KITCHEN_KEY = "harsha_kitchen_staff_session";
const LOGOUT_SYNC_KEY = "hw_secure_logout_signal";
const LOGOUT_CHANNEL_NAME = "hw_secure_auth_channel";

const INITIAL_BUFFER_SECONDS = 5;
const ADMIN_IDLE_LIMIT_MS = 15 * 60 * 1000; // 15 minutes inactivity auto-logout
const ADMIN_IDLE_WARN_MS = 60 * 1000; // 60-second warning before auto-logout

interface AuthUser {
  email: string;
}

interface OtpAuthGateProps {
  mode: "admin" | "kitchen";
  children: (ctx: {
    user: AuthUser | null;
    staff: KitchenStaff | null;
    handleSignOut: () => Promise<void>;
  }) => React.ReactNode;
}

export default function OtpAuthGate({ mode, children }: OtpAuthGateProps) {
  const [checkingSession, setCheckingSession] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [activeStaff, setActiveStaff] = useState<KitchenStaff | null>(null);

  // Admin 5-second buffering countdown + 6-box OTP state
  const [bufferSeconds, setBufferSeconds] = useState<number>(
    INITIAL_BUFFER_SECONDS
  );
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resending, setResending] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string>("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const autoSentRef = useRef(false);

  // Admin banking inactivity warning state
  const [idleSecondsLeft, setIdleSecondsLeft] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  // Kitchen Staff state
  const [staffIdInput, setStaffIdInput] = useState("");
  const [passcodeInput, setPasscodeInput] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isAuthenticated =
    (mode === "admin" && Boolean(adminUser)) ||
    (mode === "kitchen" && Boolean(activeStaff));

  const sendAdminOtp = useCallback(async (isManualResend = false) => {
    setError("");
    if (isManualResend) {
      setResending(true);
      setStatusNotice("");
    }
    try {
      const res = await fetch("/api/admin-otp/send", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Could not send OTP email.");
        return;
      }
      setResendCooldown(45);
      if (isManualResend) {
        setStatusNotice("A fresh 6-digit OTP has been sent to your email.");
      }
    } catch {
      setError("Network error while sending OTP.");
    } finally {
      if (isManualResend) setResending(false);
    }
  }, []);

  // Re-verify live server HttpOnly session (blocks BFCache & Back/Forward replay)
  const verifyServerSession = useCallback(
    async (opts?: { triggerOtpIfLoggedOut?: boolean; silent?: boolean }) => {
      if (!opts?.silent) setCheckingSession(true);

      try {
        if (mode === "admin") {
          const res = await fetch("/api/admin-otp/session", {
            method: "GET",
            cache: "no-store",
            credentials: "same-origin",
          });
          const data = (await res.json()) as {
            authenticated: boolean;
            email?: string;
          };

          if (res.ok && data.authenticated && data.email) {
            setAdminUser({ email: data.email });
            lastActivityRef.current = Date.now();
            setCheckingSession(false);
            return true;
          }

          setAdminUser(null);
          setIdleSecondsLeft(null);
          setCheckingSession(false);

          if (opts?.triggerOtpIfLoggedOut && !autoSentRef.current) {
            autoSentRef.current = true;
            setBufferSeconds(INITIAL_BUFFER_SECONDS);
            void sendAdminOtp(false);
          }
          return false;
        }

        // Kitchen mode: purge any legacy localStorage credentials and check HttpOnly cookie
        try {
          localStorage.removeItem(LEGACY_KITCHEN_KEY);
        } catch {
          // ignore
        }

        const res = await fetch("/api/kitchen-auth/session", {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = (await res.json()) as {
          authenticated: boolean;
          staff?: KitchenStaff;
        };

        if (res.ok && data.authenticated && data.staff) {
          setActiveStaff(data.staff);
          setCheckingSession(false);
          return true;
        }

        setActiveStaff(null);
        setCheckingSession(false);
        return false;
      } catch {
        setAdminUser(null);
        setActiveStaff(null);
        setCheckingSession(false);
        return false;
      }
    },
    [mode, sendAdminOtp]
  );

  // Full banking-grade logout: unmount UI -> revoke server cookie -> sync all tabs -> replace history
  const performHardLogout = useCallback(
    async (broadcast = true) => {
      setSigningOut(true);
      setAdminUser(null);
      setActiveStaff(null);
      setIdleSecondsLeft(null);
      setDigits(["", "", "", "", "", ""]);
      setPasscodeInput("");
      setError("");
      setStatusNotice("");
      autoSentRef.current = false;

      try {
        await fetch(
          mode === "admin"
            ? "/api/admin-otp/logout"
            : "/api/kitchen-auth/logout",
          {
            method: "POST",
            cache: "no-store",
            credentials: "same-origin",
          }
        );
      } catch {
        // proceed with client cleanup even if offline
      }

      try {
        localStorage.removeItem(LEGACY_KITCHEN_KEY);
        sessionStorage.clear();
        if (broadcast) {
          localStorage.setItem(LOGOUT_SYNC_KEY, `${mode}:${Date.now()}`);
        }
      } catch {
        // ignore
      }

      if (broadcast && typeof BroadcastChannel !== "undefined") {
        try {
          const ch = new BroadcastChannel(LOGOUT_CHANNEL_NAME);
          ch.postMessage({ type: "LOGOUT", mode });
          ch.close();
        } catch {
          // ignore
        }
      }

      // Replace current entry in browser history so Back/Forward cannot return to dashboard
      if (typeof window !== "undefined") {
        window.location.replace("/");
      }
    },
    [mode]
  );

  // Initial session check on mount
  useEffect(() => {
    void verifyServerSession({ triggerOtpIfLoggedOut: true });
  }, [verifyServerSession]);

  // Strict Back/Forward (BFCache), Focus, Visibility & Cross-Tab Logout Guards
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        // Restored from browser Back/Forward cache -> immediately blank & re-verify
        setAdminUser(null);
        setActiveStaff(null);
        void verifyServerSession({ triggerOtpIfLoggedOut: false });
      } else {
        void verifyServerSession({ silent: true });
      }
    };

    const handlePopState = () => {
      setAdminUser(null);
      setActiveStaff(null);
      void verifyServerSession({ triggerOtpIfLoggedOut: false });
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void verifyServerSession({ silent: true });
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_SYNC_KEY && e.newValue?.startsWith(`${mode}:`)) {
        void performHardLogout(false);
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("storage", handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(LOGOUT_CHANNEL_NAME);
        channel.onmessage = (ev: MessageEvent<{ type?: string; mode?: string }>) => {
          if (ev.data?.type === "LOGOUT" && ev.data?.mode === mode) {
            void performHardLogout(false);
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("storage", handleStorage);
      channel?.close();
    };
  }, [mode, verifyServerSession, performHardLogout]);

  // Periodic background session heartbeat (60s) -> kicks out revoked Kitchen staff or expired Admin cookies
  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(() => {
      void verifyServerSession({ silent: true });
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, [isAuthenticated, verifyServerSession]);

  // Banking-level 15-minute inactivity auto-logout for Admin panel
  useEffect(() => {
    if (mode !== "admin" || !adminUser) {
      setIdleSecondsLeft(null);
      return;
    }

    lastActivityRef.current = Date.now();

    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
      setIdleSecondsLeft(null);
    };

    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "keydown",
      "click",
      "scroll",
      "touchstart",
    ];
    events.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const checker = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = ADMIN_IDLE_LIMIT_MS - elapsed;

      if (remaining <= 0) {
        clearInterval(checker);
        void performHardLogout(true);
      } else if (remaining <= ADMIN_IDLE_WARN_MS) {
        setIdleSecondsLeft(Math.ceil(remaining / 1000));
      } else {
        setIdleSecondsLeft(null);
      }
    }, 1000);

    return () => {
      clearInterval(checker);
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
    };
  }, [mode, adminUser, performHardLogout]);

  // 5-second countdown ticker before revealing OTP input box
  useEffect(() => {
    if (mode !== "admin" || checkingSession || adminUser || signingOut) return;
    if (bufferSeconds <= 0) {
      inputRefs.current[0]?.focus();
      return;
    }
    const timer = setTimeout(() => {
      setBufferSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [mode, checkingSession, adminUser, signingOut, bufferSeconds]);

  // Resend cooldown ticker
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const verifyOtpCode = useCallback(async (code: string) => {
    if (code.length !== 6) return;
    setError("");
    setStatusNotice("");
    try {
      setSubmitting(true);
      const res = await fetch("/api/admin-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        credentials: "same-origin",
        body: JSON.stringify({ otp: code }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        email?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Invalid OTP. Please check your email.");
        setDigits(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
        return;
      }

      lastActivityRef.current = Date.now();
      setAdminUser({ email: data.email || "Admin" });
      setDigits(["", "", "", "", "", ""]);
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }, []);

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      pasted.forEach((ch, idx) => {
        next[idx] = ch;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
      if (pasted.length === 6) {
        void verifyOtpCode(next.join(""));
      }
      return;
    }

    const next = [...digits];
    next[index] = clean[0];
    setDigits(next);
    setError("");

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else {
      const fullCode = next.join("");
      if (fullCode.length === 6) {
        void verifyOtpCode(fullCode);
      }
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = digits.join("");
    if (code.length === 6) {
      void verifyOtpCode(code);
    }
  };

  const handleKitchenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanId = staffIdInput.trim().toUpperCase();
    const cleanPass = passcodeInput.trim();

    if (!cleanId || !cleanPass) {
      setError("Enter both your Staff ID and Passcode.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/kitchen-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        credentials: "same-origin",
        body: JSON.stringify({ staffId: cleanId, passcode: cleanPass }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        staff?: KitchenStaff;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.staff) {
        setError(data.error || "Invalid Staff ID or Passcode.");
        setPasscodeInput("");
        return;
      }

      setActiveStaff(data.staff);
      setPasscodeInput("");
    } catch (err) {
      console.error("Kitchen login failed:", err);
      setError("Could not verify Staff ID. Check internet connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = useCallback(async () => {
    await performHardLogout(true);
  }, [performHardLogout]);

  if (signingOut) {
    return (
      <main className="min-h-dvh bg-[#1A0400] flex flex-col items-center justify-center gap-3 text-[#FDD90C]">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-xs font-bold tracking-widest uppercase text-[#FDF0C2]/80">
          Closing Secure Session...
        </p>
      </main>
    );
  }

  if (checkingSession) {
    return (
      <main className="min-h-dvh bg-[#1A0400] flex flex-col items-center justify-center gap-3 text-[#FDD90C]">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-xs font-bold tracking-widest uppercase text-[#FDF0C2]/75">
          Verifying Secure Session...
        </p>
      </main>
    );
  }

  if (isAuthenticated) {
    return (
      <>
        {mode === "admin" && idleSecondsLeft !== null && (
          <div className="fixed bottom-4 right-4 z-[9999] max-w-sm rounded-2xl bg-[#320C03] border-2 border-[#FAB20A] p-4 shadow-2xl flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-[#FDD90C] shrink-0" />
            <div className="text-xs text-[#FCF9EE] space-y-1">
              <p className="font-black text-[#FDD90C]">
                Session Expiring in {idleSecondsLeft}s
              </p>
              <p className="text-[#FDF0C2]/80">
                Auto-logout enabled for security. Click anywhere to stay signed
                in.
              </p>
            </div>
          </div>
        )}
        {children({
          user: adminUser,
          staff: activeStaff,
          handleSignOut,
        })}
      </>
    );
  }

  if (mode === "admin") {
    const code = digits.join("");
    const ready = code.length === 6;
    const isBuffering = bufferSeconds > 0;
    const progressPercent =
      ((INITIAL_BUFFER_SECONDS - bufferSeconds) / INITIAL_BUFFER_SECONDS) * 100;
    const ringRadius = 38;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringDashOffset =
      ringCircumference * (bufferSeconds / INITIAL_BUFFER_SECONDS);

    return (
      <main
        className="relative min-h-dvh overflow-hidden bg-[#180400] text-[#FCF9EE] flex items-center justify-center px-4 py-8"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 25%, rgba(250, 178, 10, 0.24) 0%, rgba(246, 50, 171, 0.10) 38%, rgba(24, 4, 0, 1) 75%)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #FAB20A 1px, transparent 1px), linear-gradient(to bottom, #FAB20A 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />

        <div className="relative w-full max-w-[430px]">
          <div className="pointer-events-none absolute -inset-1 rounded-[2.1rem] bg-gradient-to-br from-[#FDD90C]/45 via-[#F632AB]/25 to-[#E5830F]/45 blur-xl opacity-70" />

          <div className="relative rounded-[1.95rem] bg-gradient-to-b from-[#3A0E03] via-[#2A0901] to-[#1D0500] border-2 border-[#FAB20A]/85 p-8 sm:p-9 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col items-center text-center">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[2px] bg-gradient-to-r from-transparent via-[#FFE866] to-transparent" />

            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full p-[3px] bg-gradient-to-tr from-[#F632AB] via-[#FDD90C] to-[#FAB20A] shadow-[0_0_45px_rgba(253,217,12,0.45)]">
              <div className="relative w-full h-full rounded-full overflow-hidden bg-[#240701] ring-2 ring-[#240701]">
                <Image
                  src="/images/logo.png"
                  alt="Harsha Waffles"
                  fill
                  priority
                  className="object-cover"
                />
              </div>
            </div>

            <div className="mt-5 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F632AB]/20 border border-[#F632AB]/75 text-[11px] font-extrabold uppercase tracking-widest text-[#FF9BD9]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#F632AB]" />
                Secure Admin Access
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#FDD90C]">
                Harsha Waffles Admin
              </h1>
            </div>

            {isBuffering ? (
              <div className="w-full mt-7 flex flex-col items-center gap-5">
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(250, 178, 10, 0.2)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="#FDD90C"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      className="transition-all duration-1000 ease-linear"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-mono font-black text-[#FFE033] leading-none">
                      {bufferSeconds}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FDF0C2]/70 mt-0.5">
                      sec
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-sm font-extrabold text-[#FCF9EE] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#FAB20A]" />
                    Sending Login OTP to Registered Mail...
                  </p>
                  <p className="text-xs text-[#FDF0C2]/75">
                    Please wait {bufferSeconds}{" "}
                    {bufferSeconds === 1 ? "second" : "seconds"} while we
                    prepare your verification box.
                  </p>
                </div>

                <div className="w-full h-2 rounded-full bg-[#140300] border border-[#FAB20A]/35 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#F632AB] via-[#FAB20A] to-[#FFE033] transition-all duration-1000 ease-linear"
                    style={{ width: `${Math.max(12, progressPercent)}%` }}
                  />
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleAdminSubmit}
                autoComplete="off"
                className="w-full mt-5 flex flex-col items-center gap-6"
              >
                <p className="text-xs sm:text-sm text-[#FDF0C2]/80 leading-relaxed max-w-xs">
                  Enter the <strong className="text-[#FDD90C]">6-digit OTP</strong>{" "}
                  sent to your registered admin email to unlock the dashboard.
                </p>

                <div className="w-full flex items-center justify-between gap-2 sm:gap-2.5">
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="tel"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      value={digit}
                      disabled={submitting}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      aria-label={`OTP digit ${idx + 1}`}
                      className={`w-11 h-14 sm:w-12 sm:h-15 rounded-2xl bg-[#140300] text-center text-2xl font-mono font-black text-[#FFE033] outline-none transition-all duration-150 ${
                        digit
                          ? "border-2 border-[#FDD90C] shadow-[0_0_18px_rgba(253,217,12,0.32)]"
                          : "border-2 border-[#FAB20A]/65 focus:border-[#FDD90C] focus:bg-[#230701] focus:shadow-[0_0_20px_rgba(253,217,12,0.4)]"
                      }`}
                    />
                  ))}
                </div>

                {error && (
                  <p className="text-xs font-bold text-[#FF77C8] -my-3">
                    {error}
                  </p>
                )}

                {statusNotice && !error && (
                  <p className="text-xs font-bold text-emerald-300 -my-3">
                    {statusNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || !ready}
                  className={`w-full py-4 rounded-2xl font-black text-base tracking-wide flex items-center justify-center gap-2 transition-all duration-150 ${
                    ready
                      ? "bg-gradient-to-b from-[#FFE44D] via-[#FAB20A] to-[#E5830F] text-[#240701] shadow-[0_10px_30px_rgba(250,178,10,0.48),inset_0_1px_0_rgba(255,255,255,0.6)] hover:brightness-105 active:scale-[0.98] cursor-pointer"
                      : "bg-gradient-to-b from-[#FAB20A]/90 to-[#BE4F05]/90 text-[#240701]/90 shadow-[0_6px_18px_rgba(0,0,0,0.45)] opacity-85 cursor-not-allowed"
                  }`}
                >
                  {submitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Verify & Login"
                  )}
                </button>

                <div className="w-full flex items-center justify-between pt-1">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#FDF0C2]/65 hover:text-[#FCF9EE]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Home
                  </Link>

                  <button
                    type="button"
                    disabled={resending || resendCooldown > 0}
                    onClick={() => void sendAdminOtp(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDF0C2]/75 hover:text-[#FDD90C] disabled:opacity-50 transition"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#FAB20A] ${
                        resending ? "animate-spin" : ""
                      }`}
                    />
                    {resending
                      ? "Resending OTP..."
                      : resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  // Kitchen Staff Secure Login (HttpOnly Cookie Auth)
  return (
    <main className="min-h-dvh bg-[#240701] text-[#FCF9EE] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDF0C2]/75 hover:text-[#FAB20A]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <div className="rounded-3xl bg-[#320C03] border-2 border-[#FAB20A]/75 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col items-center text-center">
            <div className="relative w-16 h-16 rounded-full border-2 border-[#FAB20A] overflow-hidden mb-3">
              <Image
                src="/images/logo.png"
                alt="Harsha Waffles"
                fill
                className="object-cover"
              />
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#FAB20A]/20 text-[#FDD90C] border border-[#FAB20A]">
              <ChefHat className="w-3.5 h-3.5" />
              Secure Kitchen Login
            </span>

            <h1 className="mt-3 text-lg font-extrabold text-[#FCF9EE]">
              Harsha Kitchen Display
            </h1>
            <p className="mt-1 text-xs text-[#FDF0C2]/70">
              Enter your Staff ID and Passcode assigned by Admin.
            </p>
          </div>

          <form
            onSubmit={handleKitchenLogin}
            autoComplete="off"
            className="mt-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-[#FDF0C2] mb-1.5">
                Kitchen Staff ID
              </label>
              <div className="relative">
                <IdCard className="w-4 h-4 text-[#FAB20A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={staffIdInput}
                  onChange={(e) =>
                    setStaffIdInput(e.target.value.toUpperCase())
                  }
                  placeholder="e.g. HW-K01"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] pl-10 pr-3.5 py-3 text-sm font-mono font-bold text-[#FCF9EE] uppercase tracking-wider outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#FDF0C2] mb-1.5">
                Staff Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#F632AB] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  required
                  maxLength={8}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter assigned passcode"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] pl-10 pr-3.5 py-3 text-sm font-mono font-bold text-[#FDD90C] tracking-widest outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-[#D10D1F]/20 border border-[#D10D1F] p-3 text-xs font-semibold text-[#FCF9EE]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FDD90C] via-[#FAB20A] to-[#E5830F] text-[#240701] font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Open Kitchen Screen"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
