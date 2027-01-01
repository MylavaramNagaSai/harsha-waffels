"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  CheckCircle2,
  Clock,
  Flame,
  BellRing,
  XCircle,
  PlusCircle,
  User,
  Phone,
  CalendarClock,
  Star,
  Send,
  Megaphone,
} from "lucide-react";
import { CustomerSession, Order, OrderItem, OrderStatus } from "@/types";
import {
  subscribeToCustomerOrders,
  subscribeToOrder,
  submitItemReview,
} from "@/lib/orders";
import { CUSTOMER_SESSION_KEY } from "@/components/CartDrawer";

const STEPS: { key: OrderStatus; label: string; sub: string }[] = [
  { key: "NEW", label: "Sent to Kitchen", sub: "Order received" },
  { key: "PREPARING", label: "Preparing", sub: "Freshly baking now" },
  {
    key: "READY",
    label: "Ready for Pickup",
    sub: "Say your Order Number at the kitchen counter",
  },
  { key: "COMPLETED", label: "Collected", sub: "Rate your items below!" },
];

function getStepIndex(status: OrderStatus): number {
  const idx = STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

function ItemReviewCard({
  order,
  item,
  alreadyReviewed,
}: {
  order: Order;
  item: OrderItem;
  alreadyReviewed: boolean;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(alreadyReviewed);

  useEffect(() => {
    if (alreadyReviewed) setSubmitted(true);
  }, [alreadyReviewed]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted || submitting) return;
    try {
      setSubmitting(true);
      await submitItemReview({
        orderId: order.id,
        orderCode: order.orderCode,
        itemId: item.itemId,
        itemName: item.name,
        customerName: order.customerName,
        mobileNumber: order.mobileNumber,
        rating,
        comment: comment.trim() || "Delicious!",
      });
      setSubmitted(true);
    } catch (err) {
      console.error("Failed to submit review:", err);
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/40 p-3 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-[#FCF9EE]">{item.name}</p>
          <p className="text-[11px] text-emerald-300">
            Review posted live on the menu. Thank you!
          </p>
        </div>
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl bg-[#240701] border border-[#F5CA49]/40 p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-[#FAB20A]">{item.name}</p>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              className="p-0.5 active:scale-110 transition"
              aria-label={`Rate ${star} stars`}
            >
              <Star
                className={`w-5 h-5 ${
                  star <= rating
                    ? "fill-[#FDD90C] text-[#FDD90C]"
                    : "text-[#7E2107]"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How was the taste? (appears below item)"
          maxLength={140}
          className="flex-1 rounded-lg bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] px-3 py-2 text-xs text-[#FCF9EE] placeholder:text-[#FDF0C2]/40 outline-none"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-3.5 py-2 rounded-lg bg-[#FAB20A] text-[#240701] text-xs font-extrabold flex items-center gap-1 active:scale-95 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          Post
        </button>
      </div>
    </form>
  );
}

function TicketContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id");

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionOrders, setSessionOrders] = useState<Order[]>([]);

  // Subscribe to selected order
  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeToOrder(orderId, (data) => {
      setOrder(data);
      setLoading(false);
    });
    return () => unsub();
  }, [orderId]);

  // Subscribe to all orders placed by this customer's mobile number (same login)
  useEffect(() => {
    let mobile = order?.mobileNumber;
    if (!mobile) {
      try {
        const raw = localStorage.getItem(CUSTOMER_SESSION_KEY);
        if (raw) mobile = (JSON.parse(raw) as CustomerSession).mobileNumber;
      } catch {
        // ignore
      }
    }
    if (!mobile) return;
    const unsub = subscribeToCustomerOrders(mobile, setSessionOrders);
    return () => unsub();
  }, [order?.mobileNumber]);

  if (loading) {
    return (
      <main className="min-h-dvh bg-[#240701] flex items-center justify-center text-[#FAB20A] text-sm font-bold">
        Loading your Order Number...
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-dvh bg-[#240701] text-[#FCF9EE] flex flex-col items-center justify-center px-6 text-center max-w-md mx-auto">
        <XCircle className="w-12 h-12 text-[#D10D1F] mb-3" />
        <h1 className="text-lg font-extrabold text-[#FAB20A]">
          Order Ticket Not Found
        </h1>
        <Link
          href="/"
          className="mt-5 px-5 py-3 rounded-xl bg-[#FAB20A] text-[#240701] font-extrabold text-sm"
        >
          Back to Menu
        </Link>
      </main>
    );
  }

  const activeStep = getStepIndex(order.status);
  const isCancelled = order.status === "CANCELLED";
  const isCompleted = order.status === "COMPLETED";

  // Deduplicate items for review section
  const uniqueItems = Array.from(
    new Map(order.items.map((it) => [it.itemId, it])).values()
  );

  return (
    <main className="min-h-dvh bg-[#240701] text-[#FCF9EE] max-w-md mx-auto px-4 py-5 pb-safe space-y-4">
      {/* Brand Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative w-10 h-10 rounded-full border-2 border-[#FAB20A] overflow-hidden">
            <Image
              src="/images/logo.png"
              alt="Harsha Waffles"
              fill
              className="object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#FAB20A]">
              HARSHA WAFFLES
            </p>
            <p className="text-[10px] font-bold text-[#F632AB] uppercase">
              Pickup Ticket
            </p>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full bg-[#320C03] border border-[#FAB20A]/60 text-xs font-extrabold text-[#FDD90C]">
          {order.tableNumber === "takeaway"
            ? "TAKEAWAY"
            : `TABLE ${order.tableNumber}`}
        </span>
      </div>

      {/* Multi-Order Switcher (Same Customer Session) */}
      {sessionOrders.length > 1 && (
        <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-2.5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDF0C2]/70 mb-2 px-1">
            Your Orders ({sessionOrders.length}) — Tap to Switch
          </p>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {sessionOrders.map((o) => {
              const active = o.id === order.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => router.replace(`/ticket?id=${o.id}`)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                    active
                      ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                      : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                  }`}
                >
                  #{o.orderNumber} • {o.status}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Unique Order Number Hero Card */}
      <section className="rounded-3xl bg-gradient-to-b from-[#3A0E04] to-[#240701] border-2 border-[#FAB20A] p-6 text-center shadow-[0_10px_35px_rgba(250,178,10,0.2)]">
        <p className="text-xs font-bold uppercase tracking-widest text-[#FDF0C2]/80">
          Your Unique Order Number
        </p>

        <div className="mt-2 text-6xl font-black tracking-tight text-[#FDD90C] drop-shadow-[0_3px_0_#7E2107]">
          #{order.orderNumber}
        </div>
        <p className="mt-1 inline-block px-3 py-0.5 rounded-md bg-[#240701] border border-[#F5CA49]/40 text-xs font-mono font-bold text-[#FAE383] tracking-widest">
          {order.orderCode}
        </p>

        {/* Kitchen Collection Instruction */}
        <div className="mt-3 rounded-xl bg-[#240701]/80 border border-[#7E2107] px-3 py-2 flex items-center justify-center gap-2 text-[11px] text-[#FDF0C2]">
          <Megaphone className="w-4 h-4 text-[#FAB20A] shrink-0" />
          <span>
            Say <strong className="text-[#FDD90C]">#{order.orderNumber}</strong>{" "}
            at the kitchen counter to collect your order.
          </span>
        </div>

        {/* Scheduled Banner if applicable */}
        {order.orderType === "SCHEDULED" && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F632AB]/20 border border-[#F632AB] text-xs font-extrabold text-[#F496BB]">
            <CalendarClock className="w-4 h-4 text-[#F632AB]" />
            Scheduled: {order.scheduledDate} at {order.scheduledTime}
          </div>
        )}

        {/* Live Status Pill */}
        <div className="mt-3">
          {isCancelled ? (
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#D10D1F]/25 border border-[#D10D1F] text-xs font-extrabold text-[#FCF9EE]">
              <XCircle className="w-4 h-4 text-[#D10D1F]" />
              Order Cancelled
            </div>
          ) : order.status === "READY" ? (
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F632AB] text-[#FCF9EE] text-xs font-extrabold animate-pulse">
              <BellRing className="w-4 h-4" />
              Ready! Collect from Kitchen Now
            </div>
          ) : order.status === "PREPARING" ? (
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E5830F]/25 border border-[#FAB20A] text-xs font-extrabold text-[#FDD90C]">
              <Flame className="w-4 h-4 text-[#FAB20A]" />
              Kitchen is Preparing Your Order
            </div>
          ) : isCompleted ? (
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600/25 border border-emerald-400 text-xs font-extrabold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              Collected — Enjoy Your Treats!
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FAB20A]/20 border border-[#FAB20A]/60 text-xs font-extrabold text-[#FAE383]">
              <Clock className="w-4 h-4" />
              Sent to Kitchen &amp; Admin
            </div>
          )}
        </div>

        {/* Customer Info */}
        <div className="mt-4 pt-3.5 border-t border-[#7E2107] flex items-center justify-center gap-5 text-xs text-[#FDF0C2]">
          <span className="flex items-center gap-1.5 font-semibold">
            <User className="w-3.5 h-3.5 text-[#FAB20A]" />
            {order.customerName}
          </span>
          <span className="flex items-center gap-1.5 font-semibold">
            <Phone className="w-3.5 h-3.5 text-[#F632AB]" />
            {order.mobileNumber}
          </span>
        </div>
      </section>

      {/* Post-Collection Reviews Section (Unlocks once Collected / COMPLETED) */}
      {isCompleted && (
        <section className="rounded-2xl bg-[#320C03] border-2 border-[#F632AB]/70 p-4 space-y-3">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F632AB] flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-[#F632AB]" />
              Rate Your Order
            </h2>
            <p className="text-[11px] text-[#FDF0C2]/75 mt-0.5">
              Your review will be displayed right underneath each item on our
              menu.
            </p>
          </div>

          <div className="space-y-2.5">
            {uniqueItems.map((item) => (
              <ItemReviewCard
                key={item.itemId}
                order={order}
                item={item}
                alreadyReviewed={
                  order.reviewedItemIds?.includes(item.itemId) ?? false
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Real-Time Progress Steps */}
      {!isCancelled && (
        <section className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FAB20A] mb-3">
            Live Order Status
          </p>
          <div className="space-y-3">
            {STEPS.map((step, index) => {
              const done = index <= activeStep;
              const isCurrent = index === activeStep;
              return (
                <div key={step.key} className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                      done
                        ? "bg-[#FAB20A] text-[#240701]"
                        : "bg-[#240701] border border-[#7E2107] text-[#FDF0C2]/40"
                    }`}
                  >
                    {done ? "✓" : index + 1}
                  </div>
                  <div className="flex-1">
                    <p
                      className={`text-xs font-bold ${
                        isCurrent
                          ? "text-[#FDD90C]"
                          : done
                          ? "text-[#FCF9EE]"
                          : "text-[#FDF0C2]/45"
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[11px] text-[#FDF0C2]/60">{step.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Itemized Receipt */}
      <section className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#FAB20A]">
            Order Details
          </h2>
          <span className="text-[11px] text-[#FDF0C2]/70">
            {new Date(order.createdAt).toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        <div className="space-y-2 divide-y divide-[#7E2107]/60">
          {order.items.map((item, idx) => (
            <div key={idx} className="pt-2 first:pt-0">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[#FCF9EE]">
                  <span className="text-[#FAB20A] font-extrabold mr-1.5">
                    {item.quantity}×
                  </span>
                  {item.name}
                </span>
                <span className="font-bold text-[#FDD90C]">
                  ₹{item.price * item.quantity}
                </span>
              </div>
              {item.notes && (
                <p className="mt-1 text-[11px] text-[#F496BB]">
                  Note: {item.notes}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-[#F5CA49]/35 flex items-center justify-between">
          <span className="text-sm font-bold text-[#FDF0C2]">
            Total (Pay at Counter)
          </span>
          <span className="text-lg font-black text-[#FDD90C]">
            ₹{order.totalAmount}
          </span>
        </div>
      </section>

      {/* Place Another Order in the Same Session */}
      <Link
        href={`/order?table=${order.tableNumber}`}
        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FDD90C] via-[#FAB20A] to-[#E5830F] text-[#240701] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition"
      >
        <PlusCircle className="w-4 h-4" />
        Place Another Order (Same Table)
      </Link>
    </main>
  );
}

export default function TicketPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#240701] flex items-center justify-center text-[#FAB20A] font-bold text-sm">
          Loading Ticket...
        </div>
      }
    >
      <TicketContent />
    </Suspense>
  );
}