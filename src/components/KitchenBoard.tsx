"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Flame,
  CheckCircle2,
  Clock,
  CalendarClock,
  Phone,
  User,
  XCircle,
  ChefHat,
  LogOut,
  Megaphone,
} from "lucide-react";
import { Order, OrderStatus } from "@/types";
import {
  getTodayIST,
  subscribeToAllOrders,
  updateOrderStatus,
} from "@/lib/orders";

type KitchenTab = "LIVE" | "SCHEDULED" | "READY" | "HISTORY";

function playKitchenChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66]; // Clear A5 -> D6 kitchen bell tone
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.16);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + idx * 0.16 + 0.35
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.36);
    });
  } catch {
    // Ignore autoplay restriction until user taps sound toggle
  }
}

function formatElapsed(createdAt: number, now: number): string {
  const diffMin = Math.max(0, Math.floor((now - createdAt) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${hrs}h ${mins}m ago`;
}

interface KitchenBoardProps {
  staffLabel?: string;
  onSignOut?: () => void;
  embeddedInAdmin?: boolean;
}

export default function KitchenBoard({
  staffLabel,
  onSignOut,
  embeddedInAdmin = false,
}: KitchenBoardProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<KitchenTab>("LIVE");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const initialLoadedRef = useRef(false);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Update elapsed timers every 30s
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Real-time Firestore listener
  useEffect(() => {
    const unsub = subscribeToAllOrders((allOrders) => {
      if (!initialLoadedRef.current) {
        allOrders.forEach((o) => seenOrderIdsRef.current.add(o.id));
        initialLoadedRef.current = true;
      } else {
        let hasBrandNew = false;
        allOrders.forEach((o) => {
          if (!seenOrderIdsRef.current.has(o.id)) {
            seenOrderIdsRef.current.add(o.id);
            if (o.status === "NEW") hasBrandNew = true;
          }
        });
        if (hasBrandNew && soundEnabledRef.current) {
          playKitchenChime();
        }
      }
      setOrders(allOrders);
    });
    return () => unsub();
  }, []);

  const today = getTodayIST();

  const queues = useMemo(() => {
    // Immediate active orders (oldest first so kitchen cooks in FIFO order)
    const live = orders
      .filter(
        (o) =>
          o.orderType === "NOW" &&
          (o.status === "NEW" || o.status === "PREPARING")
      )
      .sort((a, b) => a.createdAt - b.createdAt);

    // Upcoming 7-day scheduled orders (not yet completed/cancelled)
    const scheduled = orders
      .filter(
        (o) =>
          o.orderType === "SCHEDULED" &&
          (o.status === "NEW" || o.status === "PREPARING")
      )
      .sort((a, b) =>
        `${a.scheduledDate || ""}-${a.scheduledTime || ""}`.localeCompare(
          `${b.scheduledDate || ""}-${b.scheduledTime || ""}`
        )
      );

    // Ready for pickup at kitchen counter
    const ready = orders
      .filter((o) => o.status === "READY")
      .sort((a, b) => b.updatedAt - a.updatedAt);

    // Today's completed or cancelled orders
    const history = orders
      .filter(
        (o) =>
          o.orderDate === today &&
          (o.status === "COMPLETED" || o.status === "CANCELLED")
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);

    return { live, scheduled, ready, history };
  }, [orders, today]);

  const activeList =
    tab === "LIVE"
      ? queues.live
      : tab === "SCHEDULED"
      ? queues.scheduled
      : tab === "READY"
      ? queues.ready
      : queues.history;

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      setUpdatingId(orderId);
      await updateOrderStatus(orderId, nextStatus);
    } catch (err) {
      console.error("Failed to update status:", err);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div
      className={
        embeddedInAdmin
          ? "space-y-4"
          : "min-h-dvh bg-[#240701] text-[#FCF9EE] px-4 py-4 max-w-6xl mx-auto space-y-4 pb-safe"
      }
    >
      {/* Top Bar */}
      <header className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#FAB20A] text-[#240701] flex items-center justify-center shrink-0">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-[#FAB20A]">
              Kitchen Display Screen
            </h1>
            <p className="text-[11px] text-[#FDF0C2]/75">
              {staffLabel ? `Logged in: ${staffLabel}` : "Live Kitchen Queue"} •
              Auto-syncing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playKitchenChime();
            }}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition ${
              soundEnabled
                ? "bg-[#FAB20A]/20 border-[#FAB20A] text-[#FDD90C]"
                : "bg-[#240701] border-[#7E2107] text-[#FDF0C2]/60"
            }`}
          >
            {soundEnabled ? (
              <>
                <Bell className="w-4 h-4" />
                Sound ON
              </>
            ) : (
              <>
                <BellOff className="w-4 h-4" />
                Muted
              </>
            )}
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-2 rounded-xl bg-[#240701] border border-[#D10D1F]/70 text-xs font-extrabold text-[#FCF9EE] flex items-center gap-1.5 hover:bg-[#D10D1F]/25"
            >
              <LogOut className="w-3.5 h-3.5 text-[#D10D1F]" />
              Logout
            </button>
          )}
        </div>
      </header>

      {/* Queue Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            {
              key: "LIVE",
              label: "Live Now",
              count: queues.live.length,
              accent: "bg-[#FAB20A] text-[#240701] border-[#FDD90C]",
            },
            {
              key: "SCHEDULED",
              label: "Scheduled (7d)",
              count: queues.scheduled.length,
              accent: "bg-[#F632AB] text-[#FCF9EE] border-[#F496BB]",
            },
            {
              key: "READY",
              label: "Ready Pickup",
              count: queues.ready.length,
              accent: "bg-emerald-500 text-[#240701] border-emerald-300",
            },
            {
              key: "HISTORY",
              label: "Collected Today",
              count: queues.history.length,
              accent: "bg-[#7E2107] text-[#FCF9EE] border-[#F5CA49]",
            },
          ] as const
        ).map((t) => {
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-between transition ${
                isActive
                  ? t.accent
                  : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107]"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  isActive
                    ? "bg-black/20 text-current"
                    : "bg-[#240701] text-[#FAB20A]"
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Detailed Order Ticket Grid */}
      {activeList.length === 0 ? (
        <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-10 text-center">
          <p className="text-sm font-extrabold text-[#FAB20A]">
            No orders in this queue right now
          </p>
          <p className="mt-1 text-xs text-[#FDF0C2]/65">
            Incoming table QR orders will appear here automatically with a
            sound alert.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeList.map((order) => {
            const isBusy = updatingId === order.id;
            const isNew = order.status === "NEW";
            const isPreparing = order.status === "PREPARING";
            const isReady = order.status === "READY";

            return (
              <article
                key={order.id}
                className={`rounded-2xl bg-[#320C03] border-2 flex flex-col justify-between overflow-hidden shadow-xl ${
                  isNew
                    ? "border-[#FDD90C]"
                    : isPreparing
                    ? "border-[#E5830F]"
                    : isReady
                    ? "border-[#F632AB]"
                    : "border-[#7E2107]"
                }`}
              >
                <div>
                  {/* Ticket Header: Order # + Table + Status */}
                  <div
                    className={`px-4 py-3 flex items-center justify-between gap-2 ${
                      isNew
                        ? "bg-[#FAB20A] text-[#240701]"
                        : isReady
                        ? "bg-[#F632AB] text-[#FCF9EE]"
                        : "bg-[#421206] text-[#FCF9EE]"
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black leading-none">
                          #{order.orderNumber}
                        </span>
                        <span className="text-[11px] font-mono font-bold opacity-85">
                          {order.orderCode}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold mt-0.5 opacity-90 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatElapsed(order.createdAt, now)} •{" "}
                        {new Date(order.createdAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>

                    <span className="px-3 py-1 rounded-full bg-[#240701] text-[#FDD90C] text-xs font-black tracking-wide shrink-0">
                      {order.tableNumber === "takeaway"
                        ? "TAKEAWAY"
                        : `TABLE ${order.tableNumber}`}
                    </span>
                  </div>

                  {/* Scheduled Timing Strip */}
                  {order.orderType === "SCHEDULED" && (
                    <div className="px-4 py-2 bg-[#F632AB]/20 border-b border-[#F632AB]/50 flex items-center gap-2 text-xs font-extrabold text-[#F496BB]">
                      <CalendarClock className="w-4 h-4 text-[#F632AB] shrink-0" />
                      <span>
                        SCHEDULED: {order.scheduledDate} at{" "}
                        {order.scheduledTime}
                      </span>
                    </div>
                  )}

                  {/* Customer Info */}
                  <div className="px-4 py-2.5 bg-[#240701]/60 border-b border-[#7E2107] flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-[#FCF9EE] truncate">
                      <User className="w-3.5 h-3.5 text-[#FAB20A] shrink-0" />
                      {order.customerName}
                    </span>
                    <a
                      href={`tel:${order.mobileNumber}`}
                      className="flex items-center gap-1 font-mono font-bold text-[#F496BB] shrink-0 hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#F632AB]" />
                      {order.mobileNumber}
                    </a>
                  </div>

                  {/* Detailed Itemized List */}
                  <div className="px-4 py-3 space-y-2.5">
                    {order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="pb-2 border-b border-[#7E2107]/45 last:border-0 last:pb-0"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <span className="w-6 h-6 rounded-md bg-[#FAB20A] text-[#240701] text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                              {item.quantity}×
                            </span>
                            <div>
                              <p className="text-sm font-extrabold text-[#FCF9EE] leading-snug">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-[#FAE383]/75">
                                {item.category}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-[#FDD90C] shrink-0">
                            ₹{item.price * item.quantity}
                          </span>
                        </div>

                        {item.notes && (
                          <div className="mt-1.5 ml-8 rounded-lg bg-[#D10D1F]/20 border border-[#F632AB]/60 px-2.5 py-1.5 text-[11px] font-bold text-[#FCF9EE]">
                            Note: {item.notes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Total + One-Tap Kitchen Actions */}
                <div className="px-4 py-3 bg-[#240701]/80 border-t border-[#7E2107] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#FDF0C2]/75">
                      Total ({order.items.reduce((s, i) => s + i.quantity, 0)}{" "}
                      items)
                    </span>
                    <span className="text-base font-black text-[#FDD90C]">
                      ₹{order.totalAmount}
                    </span>
                  </div>

                  {isNew && (
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleStatusChange(order.id, "PREPARING")
                        }
                        className="col-span-2 py-2.5 rounded-xl bg-[#FAB20A] text-[#240701] font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
                      >
                        <Flame className="w-4 h-4" />
                        Start Preparing
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleStatusChange(order.id, "CANCELLED")
                        }
                        className="py-2.5 rounded-xl bg-[#240701] border border-[#D10D1F] text-[#FCF9EE] font-bold text-xs flex items-center justify-center gap-1 active:scale-95 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5 text-[#D10D1F]" />
                        Cancel
                      </button>
                    </div>
                  )}

                  {isPreparing && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(order.id, "READY")}
                      className="w-full py-3 rounded-xl bg-[#F632AB] text-[#FCF9EE] font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50 shadow"
                    >
                      <Megaphone className="w-4 h-4" />
                      Mark Ready — Call #{order.orderNumber}
                    </button>
                  )}

                  {isReady && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(order.id, "COMPLETED")}
                      className="w-full py-3 rounded-xl bg-emerald-500 text-[#240701] font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50 shadow"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Order Collected (Enable Customer Review)
                    </button>
                  )}

                  {(order.status === "COMPLETED" ||
                    order.status === "CANCELLED") && (
                    <div
                      className={`text-center py-1.5 rounded-lg text-xs font-extrabold ${
                        order.status === "COMPLETED"
                          ? "bg-emerald-950/60 text-emerald-300 border border-emerald-500/40"
                          : "bg-[#D10D1F]/20 text-red-300 border border-[#D10D1F]/40"
                      }`}
                    >
                      {order.status === "COMPLETED"
                        ? "Collected & Completed"
                        : "Cancelled"}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}