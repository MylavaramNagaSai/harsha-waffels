"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Plus,
  Minus,
  User,
  Phone,
  Loader2,
  ArrowRight,
  MessageSquare,
  Clock,
  CalendarClock,
  Zap,
  Sparkles,
} from "lucide-react";
import { CartItem, CustomerSession, OrderType, TableId } from "@/types";
import {
  getNext7DaysIST,
  getProductPricing,
  lookupCustomerByMobile,
  placeOrder,
  SCHEDULE_TIME_SLOTS,
} from "@/lib/orders";

export const CUSTOMER_SESSION_KEY = "harsha_customer_session";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  tableNumber: TableId;
  cart: CartItem[];
  onUpdateQty: (itemId: string, delta: number) => void;
  onClearCart: () => void;
}

export default function CartDrawer({
  isOpen,
  onClose,
  tableNumber,
  cart,
  onUpdateQty,
  onClearCart,
}: CartDrawerProps) {
  const router = useRouter();
  const next7Days = useMemo(() => getNext7DaysIST(), []);

  const [customerName, setCustomerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [lookupResult, setLookupResult] = useState<{
    orderCount: number;
    customerName: string | null;
  } | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const [orderNote, setOrderNote] = useState("");
  const [orderType, setOrderType] = useState<OrderType>("NOW");
  const [scheduledDate, setScheduledDate] = useState(next7Days[0]?.value ?? "");
  const [scheduledTime, setScheduledTime] = useState(SCHEDULE_TIME_SLOTS[12]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = localStorage.getItem(CUSTOMER_SESSION_KEY);
      if (raw) {
        const session = JSON.parse(raw) as CustomerSession;
        if (session.customerName) setCustomerName(session.customerName);
        if (session.mobileNumber) setMobileNumber(session.mobileNumber);
      }
    } catch {
      // ignore
    }
  }, [isOpen]);

  // Live order-count lookup whenever a valid 10-digit mobile number is entered
  useEffect(() => {
    const clean = mobileNumber.replace(/\D/g, "");
    if (!isOpen || !/^[6-9]\d{9}$/.test(clean)) {
      setLookupResult(null);
      return;
    }

    let cancelled = false;
    setLookingUp(true);
    lookupCustomerByMobile(clean)
      .then((res) => {
        if (cancelled) return;
        setLookupResult({
          orderCount: res.orderCount,
          customerName: res.customerName,
        });
        if (res.customerName) {
          setCustomerName((prev) => (prev.trim() ? prev : res.customerName!));
        }
      })
      .finally(() => {
        if (!cancelled) setLookingUp(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mobileNumber, isOpen]);

  if (!isOpen) return null;

  const now = Date.now();
  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);
  const totalAmount = cart.reduce((sum, c) => {
    const pricing = getProductPricing(c.item, now);
    return sum + pricing.effectivePrice * c.quantity;
  }, 0);
  const totalSavings = cart.reduce((sum, c) => {
    const pricing = getProductPricing(c.item, now);
    return sum + pricing.discountAmount * c.quantity;
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanName = customerName.trim();
    const cleanMobile = mobileNumber.replace(/\D/g, "");

    if (cleanName.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (orderType === "SCHEDULED" && (!scheduledDate || !scheduledTime)) {
      setError(
        "Please select both a date and time slot for your scheduled order."
      );
      return;
    }

    if (cart.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    try {
      setSubmitting(true);
      const submitNow = Date.now();
      const computedItems = cart.map((c, index) => {
        const pricing = getProductPricing(c.item, submitNow);
        return {
          itemId: c.item.id,
          name: c.item.name,
          category: c.item.category,
          price: pricing.effectivePrice,
          ...(pricing.hasActiveOffer ? { regularPrice: c.item.price } : {}),
          quantity: c.quantity,
          ...(index === 0 && orderNote.trim()
            ? { notes: orderNote.trim() }
            : {}),
        };
      });

      const computedTotal = computedItems.reduce(
        (sum, it) => sum + it.price * it.quantity,
        0
      );

      const { orderId } = await placeOrder({
        tableNumber,
        customerName: cleanName,
        mobileNumber: cleanMobile,
        orderType,
        ...(orderType === "SCHEDULED"
          ? { scheduledDate, scheduledTime }
          : {}),
        totalAmount: computedTotal,
        items: computedItems,
      });

      try {
        const session: CustomerSession = {
          customerName: cleanName,
          mobileNumber: cleanMobile,
        };
        localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(session));
      } catch {
        // ignore
      }

      onClearCart();
      onClose();
      router.push(`/ticket?id=${orderId}`);
    } catch (err) {
      console.error("Failed to place order:", err);
      setError(
        "Could not send order to kitchen. Please check your connection and try again."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl bg-[#240701] border-t-2 border-[#FAB20A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-[#320C03] border-b border-[#7E2107]">
          <div>
            <h2 className="text-base font-extrabold text-[#FAB20A]">
              Your Order ({totalItems})
            </h2>
            <p className="text-xs text-[#FDF0C2]/80">
              {tableNumber === "takeaway"
                ? "Counter / Takeaway"
                : `Table ${tableNumber}`}{" "}
              • Pay at Counter
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#240701] border border-[#F5CA49]/40 flex items-center justify-center text-[#FCF9EE] active:scale-95"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-5 pb-safe"
        >
          <div className="space-y-2.5">
            {cart.map(({ item, quantity }) => {
              const pricing = getProductPricing(item, now);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#320C03] border border-[#7E2107] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#FCF9EE] truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[#FAE383]/80">
                      {item.category} • ₹{pricing.effectivePrice}
                      {pricing.hasActiveOffer && (
                        <span className="ml-1.5 line-through text-[#FDF0C2]/45">
                          ₹{item.price}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center rounded-lg bg-[#240701] border border-[#FAB20A]/60">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="w-8 h-8 flex items-center justify-center text-[#FAB20A] active:scale-90"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-extrabold text-[#FCF9EE]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="w-8 h-8 flex items-center justify-center text-[#FAB20A] active:scale-90"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="w-12 text-right text-sm font-extrabold text-[#FDD90C]">
                      ₹{pricing.effectivePrice * quantity}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-3.5 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FAB20A] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              When Do You Want Your Order?
            </p>

            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              <label
                className={`cursor-pointer py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition select-none ${
                  orderType === "NOW"
                    ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                    : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                }`}
              >
                <input
                  type="radio"
                  name="order-type"
                  value="NOW"
                  checked={orderType === "NOW"}
                  onChange={() => setOrderType("NOW")}
                  className="sr-only"
                />
                <Zap className="w-3.5 h-3.5" />
                Order Now
              </label>

              <label
                className={`cursor-pointer py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition select-none ${
                  orderType === "SCHEDULED"
                    ? "bg-[#F632AB] text-[#FCF9EE] border-[#F496BB]"
                    : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                }`}
              >
                <input
                  type="radio"
                  name="order-type"
                  value="SCHEDULED"
                  checked={orderType === "SCHEDULED"}
                  onChange={() => setOrderType("SCHEDULED")}
                  className="sr-only"
                />
                <CalendarClock className="w-3.5 h-3.5" />
                Schedule (7 Days)
              </label>
            </div>

            {orderType === "SCHEDULED" && (
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-[#FDF0C2] mb-1.5">
                    Select Date (Next 7 Days)
                  </label>
                  <div
                    role="radiogroup"
                    className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1"
                  >
                    {next7Days.map((day) => {
                      const active = scheduledDate === day.value;
                      return (
                        <label
                          key={day.value}
                          className={`cursor-pointer shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold border transition select-none ${
                            active
                              ? "bg-[#FDD90C] text-[#240701] border-[#FAB20A]"
                              : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                          }`}
                        >
                          <input
                            type="radio"
                            name="scheduled-date"
                            value={day.value}
                            checked={active}
                            onChange={() => setScheduledDate(day.value)}
                            className="sr-only"
                          />
                          <span
                            className={`w-3 h-3 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active ? "border-[#240701]" : "border-[#FDF0C2]/45"
                            }`}
                          >
                            {active && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#240701]" />
                            )}
                          </span>
                          <span>{day.short}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#FDF0C2] mb-1.5">
                    Select Pickup / Table Time
                  </label>
                  <div
                    role="radiogroup"
                    className="grid grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1"
                  >
                    {SCHEDULE_TIME_SLOTS.map((slot) => {
                      const active = scheduledTime === slot;
                      return (
                        <label
                          key={slot}
                          className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold border transition select-none ${
                            active
                              ? "bg-[#FAB20A]/25 border-[#FDD90C] text-[#FDD90C]"
                              : "bg-[#240701] border-[#7E2107] text-[#FDF0C2]/80 hover:border-[#FAB20A]/50"
                          }`}
                        >
                          <input
                            type="radio"
                            name="scheduled-time"
                            value={slot}
                            checked={active}
                            onChange={() => setScheduledTime(slot)}
                            className="sr-only"
                          />
                          <span
                            className={`w-3 h-3 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active ? "border-[#FDD90C]" : "border-[#FDF0C2]/40"
                            }`}
                          >
                            {active && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#FDD90C]" />
                            )}
                          </span>
                          <span className="truncate">{slot}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#FDF0C2] mb-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#FAB20A]" />
              Kitchen Instructions (Optional)
            </label>
            <input
              type="text"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="e.g. Extra crispy, less chocolate, pack separately"
              maxLength={120}
              className="w-full rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] px-3.5 py-2.5 text-sm text-[#FCF9EE] placeholder:text-[#FDF0C2]/40 outline-none"
            />
          </div>

          <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FAB20A]">
                Customer Details
              </p>
              <span className="text-[10px] text-[#FDF0C2]/65">
                WhatsApp receipt sent here
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#FDF0C2] mb-1">
                Mobile Number (WhatsApp) <span className="text-[#F632AB]">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#F632AB] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  value={mobileNumber}
                  onChange={(e) =>
                    setMobileNumber(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="10-digit WhatsApp mobile number"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FDD90C] pl-10 pr-3.5 py-3 text-sm text-[#FCF9EE] placeholder:text-[#FDF0C2]/40 outline-none tracking-wider"
                />
              </div>
            </div>

            {lookingUp && (
              <p className="text-[11px] font-semibold text-[#FAE383] flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Checking your Harsha Waffles order history...
              </p>
            )}

            {!lookingUp && lookupResult && (
              <div className="rounded-xl bg-gradient-to-r from-[#FAB20A]/20 to-[#F632AB]/20 border border-[#FAB20A]/65 px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-[#FDD90C]">
                <Sparkles className="w-4 h-4 text-[#FDD90C] shrink-0" />
                <span>
                  {lookupResult.orderCount > 0
                    ? `Welcome back${
                        lookupResult.customerName
                          ? `, ${lookupResult.customerName}`
                          : ""
                      }! You've placed ${lookupResult.orderCount} ${
                        lookupResult.orderCount === 1 ? "order" : "orders"
                      } with us.`
                    : "Welcome to Harsha Waffles! This will be your 1st order with us."}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#FDF0C2] mb-1">
                Full Name <span className="text-[#F632AB]">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#FAB20A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FDD90C] pl-10 pr-3.5 py-3 text-sm text-[#FCF9EE] placeholder:text-[#FDF0C2]/40 outline-none"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-[#D10D1F]/20 border border-[#D10D1F] px-3.5 py-2.5 text-xs font-semibold text-[#FCF9EE]">
              {error}
            </div>
          )}

          <div className="pt-1 space-y-3">
            {totalSavings > 0 && (
              <div className="rounded-xl bg-[#F632AB]/20 border border-[#F632AB]/60 px-3.5 py-2 text-center text-xs font-extrabold text-[#FF9BD9]">
                You are saving ₹{totalSavings} with active offers
              </div>
            )}

            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-semibold text-[#FDF0C2]">
                Grand Total
              </span>
              <span className="text-xl font-extrabold text-[#FDD90C]">
                ₹{totalAmount}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] font-extrabold text-base flex items-center justify-center gap-2 shadow-[0_6px_25px_rgba(250,178,10,0.35)] active:scale-[0.98] disabled:opacity-60 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating Order Number...
                </>
              ) : orderType === "SCHEDULED" ? (
                <>
                  Schedule Order &amp; Get Order #
                  <ArrowRight className="w-5 h-5" />
                </>
              ) : (
                <>
                  Place Order &amp; Get Order #
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
