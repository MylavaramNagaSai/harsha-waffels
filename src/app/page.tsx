import Image from "next/image";
import Link from "next/link";
import { ChefHat, ShieldCheck, ArrowRight, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <main
      className="relative min-h-dvh overflow-hidden bg-[#180400] text-[#FCF9EE] flex flex-col items-center justify-center px-4 py-8"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 25%, rgba(250, 178, 10, 0.24) 0%, rgba(246, 50, 171, 0.10) 38%, rgba(24, 4, 0, 1) 75%)",
      }}
    >
      {/* Matching Waffle Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #FAB20A 1px, transparent 1px), linear-gradient(to bottom, #FAB20A 1px, transparent 1px)",
          backgroundSize: "42px 42px",
        }}
      />

      {/* Matching Centered Framed Card */}
      <div className="relative z-10 w-full max-w-[430px]">
        <div className="pointer-events-none absolute -inset-1 rounded-[2.1rem] bg-gradient-to-br from-[#FDD90C]/45 via-[#F632AB]/25 to-[#E5830F]/45 blur-xl opacity-70" />

        <div className="relative rounded-[1.95rem] bg-gradient-to-b from-[#3A0E03] via-[#2A0901] to-[#1D0500] border-2 border-[#FAB20A]/85 p-8 sm:p-9 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col items-center text-center">
          {/* Top Hairline Glow */}
          <div className="pointer-events-none absolute top-0 inset-x-10 h-[2px] bg-gradient-to-r from-transparent via-[#FFE866] to-transparent" />

          {/* Matching Harsha Logo Medallion */}
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full p-[3px] bg-gradient-to-tr from-[#F632AB] via-[#FDD90C] to-[#FAB20A] shadow-[0_0_45px_rgba(253,217,12,0.45)]">
            <div className="relative w-full h-full rounded-full overflow-hidden bg-[#240701] ring-2 ring-[#240701]">
              <Image
                src="/images/logo.png"
                alt="Harsha Waffles & Ice Creams"
                fill
                priority
                className="object-cover"
              />
            </div>
          </div>

          {/* Matching Pill Badge & Gold Title */}
          <div className="mt-5 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F632AB]/20 border border-[#F632AB]/75 text-[11px] font-extrabold uppercase tracking-widest text-[#FF9BD9]">
              <Sparkles className="w-3.5 h-3.5 text-[#F632AB]" />
              Staff &amp; Admin Portal
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#FDD90C]">
              Harsha Waffles
            </h1>
          </div>

          {/* Monochrome Animated Portal Buttons */}
          <div className="w-full mt-7 space-y-3.5">
            <Link
              href="/kitchen"
              style={{ animationDelay: "80ms" }}
              className="hw-portal-btn group relative overflow-hidden w-full py-4 px-5 rounded-2xl bg-[#140300]/90 hover:bg-white/[0.08] border border-white/20 hover:border-white/50 text-white flex items-center justify-between transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.55)] active:scale-[0.98]"
            >
              <span
                aria-hidden="true"
                className="hw-shimmer-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
              />
              <div className="relative z-10 flex items-center gap-3.5 text-left">
                <span className="w-11 h-11 rounded-xl bg-white/[0.07] border border-white/15 text-white flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:bg-white/15 group-hover:border-white/35">
                  <ChefHat className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-base font-bold text-white leading-tight">
                    Chef Login
                  </p>
                  <p className="text-xs font-medium text-white/60 mt-0.5">
                    Open Live Kitchen Board
                  </p>
                </div>
              </div>
              <ArrowRight className="relative z-10 w-5 h-5 text-white/60 transition-all duration-300 group-hover:text-white group-hover:translate-x-1.5" />
            </Link>

            <Link
              href="/admin"
              style={{ animationDelay: "180ms" }}
              className="hw-portal-btn group relative overflow-hidden w-full py-4 px-5 rounded-2xl bg-[#140300]/90 hover:bg-white/[0.08] border border-white/20 hover:border-white/50 text-white flex items-center justify-between transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.55)] active:scale-[0.98]"
            >
              <span
                aria-hidden="true"
                style={{ animationDelay: "1.4s" }}
                className="hw-shimmer-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
              />
              <div className="relative z-10 flex items-center gap-3.5 text-left">
                <span className="w-11 h-11 rounded-xl bg-white/[0.07] border border-white/15 text-white flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:bg-white/15 group-hover:border-white/35">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-base font-bold text-white leading-tight">
                    Admin Login
                  </p>
                  <p className="text-xs font-medium text-white/60 mt-0.5">
                    Open Admin Control Board
                  </p>
                </div>
              </div>
              <ArrowRight className="relative z-10 w-5 h-5 text-white/60 transition-all duration-300 group-hover:text-white group-hover:translate-x-1.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Compact Developer Credit */}
      <footer className="relative z-10 mt-8 text-center space-y-0.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#FDF0C2]/50">
          Designed &amp; Developed By
        </p>
        <a
          href="https://www.mylavaramsai.me/"
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm sm:text-base font-bold tracking-wide text-[#FDF0C2]/85 hover:text-[#FDD90C] transition-colors"
        >
          Mylavaram Naga Sai
        </a>
      </footer>
    </main>
  );
}
