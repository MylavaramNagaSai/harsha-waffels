"use client";

import Link from "next/link";
import Image from "next/image";
import { UtensilsCrossed, ShoppingBag, ChefHat, ShieldCheck } from "lucide-react";

const TABLES = ["1", "2", "3", "4"] as const;

export default function HomePage() {
  return (
    <main className="min-h-dvh bg-[#240701] text-[#FCF9EE] flex flex-col items-center justify-between px-4 py-8 max-w-md mx-auto">
      {/* Brand Hero */}
      <div className="w-full flex flex-col items-center text-center mt-2">
        <div className="relative w-40 h-40 rounded-full p-1 bg-gradient-to-b from-[#FDD90C] via-[#FAB20A] to-[#BE4F05] shadow-[0_0_40px_rgba(250,178,10,0.28)]">
          <div className="relative w-full h-full rounded-full overflow-hidden bg-[#240701]">
            <Image
              src="/images/logo.png"
              alt="Harsha Waffles & Ice Creams"
              fill
              priority
              className="object-cover"
            />
          </div>
        </div>

        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-[#FAB20A]">
          HARSHA WAFFLES
        </h1>
        <p className="text-sm font-bold tracking-widest uppercase text-[#F632AB]">
          &amp; ICE CREAMS
        </p>
        <p className="mt-2 text-xs text-[#FDF0C2]/80 tracking-wide">
          FRESH • CRISPY • DELICIOUS
        </p>
      </div>

      {/* Table Selector Card */}
      <section className="w-full my-8 rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-5 shadow-xl">
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FAB20A] text-[#240701] text-xs font-extrabold uppercase tracking-wider">
            Select Your Table
          </span>
        </div>

        <p className="text-center text-xs text-[#FDF0C2]/80 mb-4">
          Scan the QR code on your table or tap your table number below to order
          directly to the kitchen.
        </p>

        <div className="grid grid-cols-2 gap-3">
          {TABLES.map((t) => (
            <Link
              key={t}
              href={`/order?table=${t}`}
              className="group flex flex-col items-center justify-center py-4 rounded-xl bg-[#240701] border border-[#F5CA49]/45 active:scale-95 transition hover:border-[#FDD90C] hover:bg-[#421206]"
            >
              <UtensilsCrossed className="w-5 h-5 text-[#FAB20A] mb-1.5" />
              <span className="text-base font-extrabold text-[#FCF9EE]">
                Table {t}
              </span>
              <span className="text-[11px] text-[#FAE383]/80">
                Tap to open menu
              </span>
            </Link>
          ))}
        </div>

        <Link
          href="/order?table=takeaway"
          className="mt-3 w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-[#FAB20A] to-[#E5830F] text-[#240701] font-extrabold text-sm active:scale-[0.98] transition shadow-lg"
        >
          <ShoppingBag className="w-4 h-4" />
          Counter / Takeaway Order
        </Link>
      </section>

      {/* Staff Quick Links & Footer */}
      <footer className="w-full flex flex-col items-center gap-3 pb-safe">
        <div className="flex items-center gap-3">
          <Link
            href="/kitchen"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#320C03] border border-[#7E2107] text-xs font-semibold text-[#FDF0C2] hover:border-[#FAB20A]"
          >
            <ChefHat className="w-3.5 h-3.5 text-[#FAB20A]" />
            Kitchen Screen
          </Link>
          <Link
            href="/admin"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#320C03] border border-[#7E2107] text-xs font-semibold text-[#FDF0C2] hover:border-[#F632AB]"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#F632AB]" />
            Admin &amp; QRs
          </Link>
        </div>

        <p className="text-[11px] text-[#FDF0C2]/50">
          Designed &amp; Developed by Mylavaram Naga Sai
        </p>
      </footer>
    </main>
  );
}