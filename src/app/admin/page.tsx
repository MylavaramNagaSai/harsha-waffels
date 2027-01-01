"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ClipboardList,
  ChefHat,
  Smartphone,
  Users,
  QrCode,
  Star,
  LogOut,
  Search,
  CalendarClock,
  Plus,
  Trash2,
  Power,
  ExternalLink,
  IndianRupee,
  PackagePlus,
  CheckCircle2,
  MessageCircle,
  Phone,
  XCircle,
} from "lucide-react";
import OtpAuthGate from "@/components/OtpAuthGate";
import KitchenBoard from "@/components/KitchenBoard";
import TableQRManager from "@/components/TableQRManager";
import ProductManager from "@/components/ProductManager";
import {
  CustomerProfile,
  ItemReview,
  KitchenStaff,
  MenuGroup,
  MenuItem,
  Order,
  OrderStatus,
} from "@/types";
import {
  deleteReview,
  getTodayIST,
  markOrderReceiptSent,
  removeKitchenStaff,
  subscribeToAllOrders,
  subscribeToAllReviews,
  subscribeToCustomers,
  subscribeToKitchenStaff,
  subscribeToMenus,
  subscribeToProducts,
  toggleStaffActive,
  updateOrderStatus,
  upsertKitchenStaff,
} from "@/lib/orders";
import { buildWhatsAppReceiptUrl } from "@/lib/whatsapp";

type AdminTab =
  | "ORDERS"
  | "COMPLETED"
  | "CUSTOMERS"
  | "PRODUCTS"
  | "KITCHEN"
  | "CUSTOMER"
  | "STAFF"
  | "QRS"
  | "REVIEWS";

const ORDER_STATUS_OPTIONS: {
  value: OrderStatus;
  label: string;
  activeClass: string;
  dotClass: string;
}[] = [
  {
    value: "NEW",
    label: "NEW",
    activeClass: "bg-[#FAB20A]/20 border-[#FDD90C] text-[#FDD90C]",
    dotClass: "bg-[#FDD90C]",
  },
  {
    value: "PREPARING",
    label: "PREPARING",
    activeClass: "bg-orange-500/20 border-orange-400 text-orange-300",
    dotClass: "bg-orange-400",
  },
  {
    value: "READY",
    label: "READY",
    activeClass: "bg-sky-500/20 border-sky-400 text-sky-300",
    dotClass: "bg-sky-400",
  },
  {
    value: "COMPLETED",
    label: "COMPLETED",
    activeClass: "bg-emerald-500/20 border-emerald-400 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
  {
    value: "CANCELLED",
    label: "CANCELLED",
    activeClass: "bg-[#D10D1F]/25 border-[#D10D1F] text-red-300",
    dotClass: "bg-[#D10D1F]",
  },
];

function AdminDashboard({
  adminEmail,
  onSignOut,
}: {
  adminEmail: string;
  onSignOut: () => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>("ORDERS");

  const [orders, setOrders] = useState<Order[]>([]);
  const [savedCustomers, setSavedCustomers] = useState<CustomerProfile[]>([]);
  const [menus, setMenus] = useState<MenuGroup[]>([]);
  const [products, setProducts] = useState<MenuItem[]>([]);
  const [staffList, setStaffList] = useState<KitchenStaff[]>([]);
  const [reviews, setReviews] = useState<ItemReview[]>([]);

  // Active Orders Filter
  const [orderSearch, setOrderSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "TODAY" | "SCHEDULED" | "READY"
  >("ALL");

  // Completed Orders Filter
  const [completedSearch, setCompletedSearch] = useState("");
  const [completedFilter, setCompletedFilter] = useState<
    "ALL" | "TODAY" | "COMPLETED" | "CANCELLED"
  >("ALL");

  // Customers Search
  const [customerSearch, setCustomerSearch] = useState("");

  // Quick WhatsApp Receipt Toast Banner
  const [receiptToast, setReceiptToast] = useState<{
    order: Order;
    waUrl: string;
  } | null>(null);

  const [previewTable, setPreviewTable] = useState<"1" | "2" | "3" | "4">("1");

  const [newStaffId, setNewStaffId] = useState("HW-K01");
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffPasscode, setNewStaffPasscode] = useState("");
  const [newStaffPhone, setNewStaffPhone] = useState("");
  const [newStaffRole, setNewStaffRole] = useState("Kitchen Chef");
  const [staffMsg, setStaffMsg] = useState("");
  const [savingStaff, setSavingStaff] = useState(false);

  useEffect(() => {
    const u1 = subscribeToAllOrders(setOrders);
    const u2 = subscribeToMenus(setMenus);
    const u3 = subscribeToProducts(setProducts);
    const u4 = subscribeToKitchenStaff(setStaffList);
    const u5 = subscribeToAllReviews(setReviews);
    const u6 = subscribeToCustomers(setSavedCustomers);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, []);

  const today = getTodayIST();

  useEffect(() => {
    if (staffList.length > 0 && !newStaffName) {
      const nextNum = String(staffList.length + 1).padStart(2, "0");
      setNewStaffId(`HW-K${nextNum}`);
    }
  }, [staffList.length, newStaffName]);

  // Build accurate per-mobile order counts from live orders + saved customer records
  const customerDirectory = useMemo(() => {
    const map = new Map<string, CustomerProfile>();

    savedCustomers.forEach((c) => {
      map.set(c.mobileNumber, { ...c });
    });

    orders.forEach((o) => {
      if (o.status === "CANCELLED") return;
      const mobile = o.mobileNumber.replace(/\D/g, "");
      if (!mobile) return;

      const existing = map.get(mobile);
      if (!existing) {
        map.set(mobile, {
          id: mobile,
          mobileNumber: mobile,
          customerName: o.customerName,
          orderCount: 0,
          completedCount: 0,
          totalSpent: 0,
          lastOrderAt: o.createdAt,
          createdAt: o.createdAt,
        });
      }
    });

    // Recompute exact totals from orders for every mobile number
    const counts = new Map<
      string,
      { total: number; completed: number; spent: number; lastAt: number; name: string }
    >();

    orders.forEach((o) => {
      if (o.status === "CANCELLED") return;
      const mobile = o.mobileNumber.replace(/\D/g, "");
      if (!mobile) return;
      const prev = counts.get(mobile) || {
        total: 0,
        completed: 0,
        spent: 0,
        lastAt: 0,
        name: o.customerName,
      };
      prev.total += 1;
      if (o.status === "COMPLETED") prev.completed += 1;
      prev.spent += o.totalAmount || 0;
      if (o.createdAt >= prev.lastAt) {
        prev.lastAt = o.createdAt;
        prev.name = o.customerName;
      }
      counts.set(mobile, prev);
    });

    counts.forEach((c, mobile) => {
      const existing = map.get(mobile);
      map.set(mobile, {
        id: mobile,
        mobileNumber: mobile,
        customerName: c.name,
        orderCount: c.total,
        completedCount: c.completed,
        totalSpent: c.spent,
        lastOrderAt: c.lastAt,
        createdAt: existing?.createdAt ?? c.lastAt,
      });
    });

    return Array.from(map.values()).sort(
      (a, b) => (b.lastOrderAt ?? 0) - (a.lastOrderAt ?? 0)
    );
  }, [orders, savedCustomers]);

  const orderCountByMobile = useMemo(() => {
    const m = new Map<string, number>();
    customerDirectory.forEach((c) => m.set(c.mobileNumber, c.orderCount));
    return m;
  }, [customerDirectory]);

  // Split Active Orders vs Completed/Closed Orders
  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "NEW" || o.status === "PREPARING" || o.status === "READY"
      ),
    [orders]
  );

  const completedOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "COMPLETED" || o.status === "CANCELLED"
      ),
    [orders]
  );

  const stats = useMemo(() => {
    const todayOrders = orders.filter(
      (o) => o.orderDate === today && o.status !== "CANCELLED"
    );
    const todayRevenue = todayOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const upcomingScheduled = activeOrders.filter(
      (o) => o.orderType === "SCHEDULED"
    ).length;

    return {
      todayCount: todayOrders.length,
      todayRevenue,
      activeKitchen: activeOrders.length,
      upcomingScheduled,
    };
  }, [orders, activeOrders, today]);

  const filteredActiveOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return activeOrders.filter((o) => {
      if (activeFilter === "TODAY" && o.orderDate !== today) return false;
      if (activeFilter === "SCHEDULED" && o.orderType !== "SCHEDULED")
        return false;
      if (activeFilter === "READY" && o.status !== "READY") return false;

      if (!q) return true;
      return (
        String(o.orderNumber).includes(q) ||
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.mobileNumber.includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [activeOrders, orderSearch, activeFilter, today]);

  const filteredCompletedOrders = useMemo(() => {
    const q = completedSearch.trim().toLowerCase();
    return completedOrders.filter((o) => {
      if (completedFilter === "TODAY" && o.orderDate !== today) return false;
      if (completedFilter === "COMPLETED" && o.status !== "COMPLETED")
        return false;
      if (completedFilter === "CANCELLED" && o.status !== "CANCELLED")
        return false;

      if (!q) return true;
      return (
        String(o.orderNumber).includes(q) ||
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.mobileNumber.includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [completedOrders, completedSearch, completedFilter, today]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customerDirectory;
    return customerDirectory.filter(
      (c) =>
        c.customerName.toLowerCase().includes(q) || c.mobileNumber.includes(q)
    );
  }, [customerDirectory, customerSearch]);

  const openWhatsAppReceipt = (order: Order, overrideStatus?: OrderStatus) => {
    const effectiveOrder: Order = overrideStatus
      ? { ...order, status: overrideStatus }
      : order;
    const count =
      orderCountByMobile.get(order.mobileNumber.replace(/\D/g, "")) ||
      order.customerOrderCount ||
      1;
    const waUrl = buildWhatsAppReceiptUrl(effectiveOrder, count);
    window.open(waUrl, "_blank", "noopener,noreferrer");
    void markOrderReceiptSent(order.id);
    setReceiptToast({ order: effectiveOrder, waUrl });
  };

  const handleOrderStatusChange = (order: Order, nextStatus: OrderStatus) => {
    // Open WhatsApp receipt synchronously on user click when preparation finishes (READY) or COMPLETED
    if (nextStatus === "COMPLETED" || nextStatus === "READY") {
      openWhatsAppReceipt(order, nextStatus);
    }

    void updateOrderStatus(order.id, nextStatus, {
      mobileNumber: order.mobileNumber,
      customerName: order.customerName,
    });
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffMsg("");
    if (
      !newStaffId.trim() ||
      !newStaffName.trim() ||
      newStaffPasscode.trim().length < 4
    ) {
      setStaffMsg("Enter Staff ID, Name, and a Passcode (at least 4 digits).");
      return;
    }

    try {
      setSavingStaff(true);
      await upsertKitchenStaff({
        staffId: newStaffId,
        name: newStaffName,
        passcode: newStaffPasscode,
        phoneNumber: newStaffPhone.replace(/\D/g, ""),
        role: newStaffRole,
      });
      setStaffMsg(
        `Staff ID ${newStaffId.toUpperCase()} saved. Share ID and Passcode with staff to log into /kitchen.`
      );
      setNewStaffName("");
      setNewStaffPasscode("");
      setNewStaffPhone("");
    } catch (err) {
      console.error("Failed to create staff:", err);
      setStaffMsg("Error saving staff ID. Please try again.");
    } finally {
      setSavingStaff(false);
    }
  };

  const TABS: {
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      key: "ORDERS",
      label: "Active Orders",
      icon: ClipboardList,
      badge: activeOrders.length,
    },
    {
      key: "COMPLETED",
      label: "Completed Orders",
      icon: CheckCircle2,
      badge: completedOrders.length,
    },
    {
      key: "CUSTOMERS",
      label: "Customers",
      icon: Phone,
      badge: customerDirectory.length,
    },
    {
      key: "PRODUCTS",
      label: "Menus & Items",
      icon: PackagePlus,
      badge: products.length,
    },
    {
      key: "KITCHEN",
      label: "Kitchen View",
      icon: ChefHat,
      badge: stats.activeKitchen,
    },
    { key: "CUSTOMER", label: "Customer View", icon: Smartphone },
    {
      key: "STAFF",
      label: "Staff IDs",
      icon: Users,
      badge: staffList.length,
    },
    { key: "QRS", label: "4 Table QRs", icon: QrCode },
    {
      key: "REVIEWS",
      label: "Reviews",
      icon: Star,
      badge: reviews.length,
    },
  ];

  return (
    <div className="min-h-dvh bg-[#240701] text-[#FCF9EE] pb-safe">
      <header className="sticky top-0 z-30 bg-[#240701]/95 backdrop-blur-md border-b-2 border-[#F5CA49]/35 px-6 py-4 print:hidden">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative w-14 h-14 rounded-full border-2 border-[#FAB20A] overflow-hidden shrink-0 shadow-[0_0_20px_rgba(250,178,10,0.3)]">
              <Image
                src="/images/logo.png"
                alt="Harsha Waffles"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-[#FAB20A]">
                HARSHA ADMIN CONTROL
              </h1>
              <p className="text-xs sm:text-sm text-[#F496BB] font-semibold">
                {adminEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="px-5 py-2.5 rounded-xl bg-[#320C03] border-2 border-[#D10D1F]/75 text-sm font-extrabold text-[#FCF9EE] flex items-center gap-2 hover:bg-[#D10D1F]/25 transition"
          >
            <LogOut className="w-4 h-4 text-[#D10D1F]" />
            Logout
          </button>
        </div>

        <nav className="max-w-[1600px] mx-auto mt-4 flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`shrink-0 px-4 py-3 rounded-2xl text-sm font-extrabold border-2 flex items-center gap-2 transition ${
                  active
                    ? "bg-gradient-to-r from-[#FFE033] to-[#FAB20A] text-[#240701] border-[#FDD90C] shadow-lg"
                    : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107] hover:border-[#FAB20A]/70"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
                {typeof t.badge === "number" && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-black ${
                      active
                        ? "bg-[#240701] text-[#FDD90C]"
                        : "bg-[#240701] text-[#FAB20A]"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-[1600px] mx-auto px-6 py-6 space-y-6">
        {/* WhatsApp Receipt Confirmation Banner */}
        {receiptToast && (
          <div className="rounded-2xl bg-emerald-950/85 border-2 border-emerald-400/80 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-3">
              <MessageCircle className="w-6 h-6 text-emerald-300 shrink-0" />
              <div className="text-sm">
                <p className="font-black text-emerald-200">
                  Order #{receiptToast.order.orderNumber} ({receiptToast.order.status}) — WhatsApp Receipt Ready for {receiptToast.order.customerName}
                </p>
                <p className="text-xs text-emerald-300/85">
                  Customer mobile {receiptToast.order.mobileNumber} saved. If WhatsApp didn&apos;t open automatically, click the button on the right.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={receiptToast.waUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-emerald-500 text-[#052e16] text-xs font-black flex items-center gap-1.5 hover:bg-emerald-400"
              >
                <MessageCircle className="w-4 h-4" />
                Open WhatsApp Receipt
              </a>
              <button
                type="button"
                onClick={() => setReceiptToast(null)}
                className="px-3 py-2 rounded-xl bg-[#240701] border border-emerald-500/40 text-xs font-bold text-emerald-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: ACTIVE ORDERS (Only NEW / PREPARING / READY) */}
        {activeTab === "ORDERS" && (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/45 p-5">
                <p className="text-xs sm:text-sm font-bold text-[#FDF0C2]/80 uppercase">
                  Today&apos;s Orders
                </p>
                <p className="mt-1.5 text-3xl sm:text-4xl font-black text-[#FDD90C]">
                  {stats.todayCount}
                </p>
              </div>
              <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/45 p-5">
                <p className="text-xs sm:text-sm font-bold text-[#FDF0C2]/80 uppercase">
                  Today&apos;s Revenue
                </p>
                <p className="mt-1.5 text-3xl sm:text-4xl font-black text-emerald-400 flex items-center">
                  <IndianRupee className="w-7 h-7" />
                  {stats.todayRevenue}
                </p>
              </div>
              <div className="rounded-2xl bg-[#320C03] border border-[#FAB20A]/65 p-5">
                <p className="text-xs sm:text-sm font-bold text-[#FDF0C2]/80 uppercase">
                  Active in Kitchen
                </p>
                <p className="mt-1.5 text-3xl sm:text-4xl font-black text-[#FAB20A]">
                  {stats.activeKitchen}
                </p>
              </div>
              <div className="rounded-2xl bg-[#320C03] border border-[#F632AB]/65 p-5">
                <p className="text-xs sm:text-sm font-bold text-[#FDF0C2]/80 uppercase">
                  Scheduled (Next 7d)
                </p>
                <p className="mt-1.5 text-3xl sm:text-4xl font-black text-[#F632AB]">
                  {stats.upcomingScheduled}
                </p>
              </div>
            </section>

            <section className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-[#FAB20A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search active order #, pickup code, customer name, mobile, or item..."
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] pl-11 pr-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {(
                  [
                    ["ALL", "All Active"],
                    ["TODAY", "Today"],
                    ["READY", "Ready"],
                    ["SCHEDULED", "Scheduled"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveFilter(key)}
                    className={`shrink-0 px-4 py-2.5 rounded-xl text-sm font-extrabold border ${
                      activeFilter === key
                        ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                        : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-4">
              {filteredActiveOrders.length === 0 ? (
                <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-10 text-center space-y-2">
                  <p className="text-lg font-extrabold text-[#FAB20A]">
                    No active orders right now
                  </p>
                  <p className="text-sm text-[#FDF0C2]/75">
                    Completed orders move automatically to the{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("COMPLETED")}
                      className="text-[#FDD90C] font-bold underline"
                    >
                      Completed Orders ({completedOrders.length})
                    </button>{" "}
                    section.
                  </p>
                </div>
              ) : (
                filteredActiveOrders.map((order) => {
                  const custCount =
                    orderCountByMobile.get(
                      order.mobileNumber.replace(/\D/g, "")
                    ) || 1;

                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/45 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-2xl font-black text-[#FDD90C]">
                            #{order.orderNumber}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#240701] border border-[#7E2107] text-xs font-mono font-bold text-[#FAE383]">
                            {order.orderCode}
                          </span>
                          <span className="px-3 py-1 rounded-full bg-[#FAB20A] text-[#240701] text-xs font-black">
                            {order.tableNumber === "takeaway"
                              ? "TAKEAWAY"
                              : `TABLE ${order.tableNumber}`}
                          </span>
                          {order.orderType === "SCHEDULED" && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F632AB]/20 border border-[#F632AB] text-xs font-bold text-[#F496BB]">
                              <CalendarClock className="w-3.5 h-3.5" />
                              {order.scheduledDate} • {order.scheduledTime}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {order.status === "READY" && (
                            <button
                              type="button"
                              onClick={() => openWhatsAppReceipt(order)}
                              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052e16] text-xs sm:text-sm font-black flex items-center gap-1.5 shadow"
                            >
                              <MessageCircle className="w-4 h-4" />
                              {order.receiptSentAt
                                ? "Resend WhatsApp Receipt"
                                : "Send WhatsApp Receipt"}
                            </button>
                          )}
                          <span className="text-2xl font-black text-[#FDD90C]">
                            ₹{order.totalAmount}
                          </span>
                        </div>
                      </div>

                      {/* Status Radio Buttons (Only shown on Active Orders) */}
                      <div
                        role="radiogroup"
                        aria-label={`Order ${order.orderNumber} status`}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#FDF0C2]/70 mr-1">
                          Status:
                        </span>
                        {ORDER_STATUS_OPTIONS.map((opt) => {
                          const checked = order.status === opt.value;
                          return (
                            <label
                              key={opt.value}
                              className={`cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition select-none ${
                                checked
                                  ? opt.activeClass
                                  : "bg-[#240701] border-[#7E2107] text-[#FDF0C2]/75 hover:border-[#FAB20A]/60"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`order-status-${order.id}`}
                                value={opt.value}
                                checked={checked}
                                onChange={() =>
                                  handleOrderStatusChange(order, opt.value)
                                }
                                className="sr-only"
                              />
                              <span
                                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                  checked
                                    ? "border-current"
                                    : "border-[#FDF0C2]/40"
                                }`}
                              >
                                {checked && (
                                  <span
                                    className={`w-2 h-2 rounded-full ${opt.dotClass}`}
                                  />
                                )}
                              </span>
                              <span>{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>

                      <div className="text-sm text-[#FDF0C2]/85 flex flex-wrap items-center gap-x-6 gap-y-1">
                        <span>
                          Customer:{" "}
                          <strong className="text-[#FCF9EE]">
                            {order.customerName}
                          </strong>
                        </span>
                        <span>
                          Mobile:{" "}
                          <strong className="font-mono text-[#F496BB]">
                            {order.mobileNumber}
                          </strong>
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#240701] border border-[#FAB20A]/45 text-xs font-bold text-[#FDD90C]">
                          {custCount === 1
                            ? "1st Order"
                            : `${custCount} Total Orders`}
                        </span>
                        <span>
                          Placed:{" "}
                          {new Date(order.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <div className="rounded-xl bg-[#240701]/75 border border-[#7E2107] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-[#FCF9EE]">
                              <strong className="text-[#FAB20A] mr-1.5">
                                {item.quantity}×
                              </strong>
                              {item.name}
                              {item.notes && (
                                <span className="ml-2 text-[#F496BB] italic">
                                  ({item.notes})
                                </span>
                              )}
                            </span>
                            <span className="font-bold text-[#FAE383] ml-2">
                              ₹{item.price * item.quantity}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </>
        )}

        {/* TAB 2: COMPLETED ORDERS (Moved completely here, radio buttons hidden, WhatsApp receipt ready) */}
        {activeTab === "COMPLETED" && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-[#320C03] border border-emerald-500/40 p-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={completedSearch}
                  onChange={(e) => setCompletedSearch(e.target.value)}
                  placeholder="Search completed order #, customer name, mobile, or item..."
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-emerald-400 pl-11 pr-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {(
                  [
                    ["ALL", "All Closed"],
                    ["TODAY", "Today"],
                    ["COMPLETED", "Completed"],
                    ["CANCELLED", "Cancelled"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCompletedFilter(key)}
                    className={`shrink-0 px-4 py-2.5 rounded-xl text-sm font-extrabold border ${
                      completedFilter === key
                        ? "bg-emerald-500 text-[#052e16] border-emerald-300"
                        : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCompletedOrders.length === 0 ? (
              <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-10 text-center text-base text-[#FDF0C2]/80">
                No completed orders match this filter yet.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredCompletedOrders.map((order) => {
                  const isCompleted = order.status === "COMPLETED";
                  const custCount =
                    orderCountByMobile.get(
                      order.mobileNumber.replace(/\D/g, "")
                    ) || 1;

                  return (
                    <div
                      key={order.id}
                      className={`rounded-2xl bg-[#320C03] border-2 p-5 space-y-3.5 ${
                        isCompleted
                          ? "border-emerald-500/45"
                          : "border-[#D10D1F]/50 opacity-80"
                      }`}
                    >
                      {/* Header Row: Locked Status Badge (NO radio buttons) + WhatsApp Receipt Button */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-2xl font-black text-[#FDD90C]">
                            #{order.orderNumber}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#240701] border border-[#7E2107] text-xs font-mono font-bold text-[#FAE383]">
                            {order.orderCode}
                          </span>
                          <span className="px-3 py-1 rounded-full bg-[#FAB20A] text-[#240701] text-xs font-black">
                            {order.tableNumber === "takeaway"
                              ? "TAKEAWAY"
                              : `TABLE ${order.tableNumber}`}
                          </span>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-xs font-black text-emerald-300">
                              <CheckCircle2 className="w-4 h-4" />
                              COMPLETED
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#D10D1F]/25 border border-[#D10D1F] text-xs font-black text-red-300">
                              <XCircle className="w-4 h-4" />
                              CANCELLED
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {isCompleted && (
                            <button
                              type="button"
                              onClick={() => openWhatsAppReceipt(order)}
                              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052e16] text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg active:scale-95 transition"
                            >
                              <MessageCircle className="w-4 h-4" />
                              {order.receiptSentAt
                                ? "Receipt Sent ✓ (Resend)"
                                : "Send WhatsApp Receipt"}
                            </button>
                          )}
                          <span className="text-2xl font-black text-[#FDD90C]">
                            ₹{order.totalAmount}
                          </span>
                        </div>
                      </div>

                      <div className="text-sm text-[#FDF0C2]/85 flex flex-wrap items-center gap-x-6 gap-y-1">
                        <span>
                          Customer:{" "}
                          <strong className="text-[#FCF9EE]">
                            {order.customerName}
                          </strong>
                        </span>
                        <span>
                          Saved Mobile:{" "}
                          <strong className="font-mono text-[#F496BB]">
                            {order.mobileNumber}
                          </strong>
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#240701] border border-emerald-500/45 text-xs font-bold text-emerald-300">
                          {custCount === 1
                            ? "1 Order with us"
                            : `${custCount} Orders with us`}
                        </span>
                        <span>
                          Placed:{" "}
                          {new Date(order.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {order.completedAt && (
                          <span>
                            Completed:{" "}
                            {new Date(order.completedAt).toLocaleString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </span>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#240701]/75 border border-[#7E2107] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-[#FCF9EE]">
                              <strong className="text-[#FAB20A] mr-1.5">
                                {item.quantity}×
                              </strong>
                              {item.name}
                              {item.notes && (
                                <span className="ml-2 text-[#F496BB] italic">
                                  ({item.notes})
                                </span>
                              )}
                            </span>
                            <span className="font-bold text-[#FAE383] ml-2">
                              ₹{item.price * item.quantity}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: SAVED CUSTOMERS DIRECTORY */}
        {activeTab === "CUSTOMERS" && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/45 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#FAB20A]">
                  Saved Customer Mobile Numbers ({customerDirectory.length})
                </h2>
                <p className="text-sm text-[#FDF0C2]/75">
                  Automatically saved from orders. Returning customers are
                  greeted with their order count when they scan any table QR.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-5 h-5 text-[#FAB20A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer name or mobile..."
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] pl-11 pr-4 py-2.5 text-sm text-[#FCF9EE] outline-none"
                />
              </div>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-10 text-center text-base text-[#FDF0C2]/80">
                No customers saved yet. Customer numbers are saved automatically
                whenever orders are placed or completed.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCustomers.map((cust) => (
                  <div
                    key={cust.mobileNumber}
                    className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-black text-[#FCF9EE]">
                          {cust.customerName}
                        </p>
                        <p className="text-sm font-mono font-bold text-[#F496BB] mt-0.5">
                          +91 {cust.mobileNumber}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#FAB20A] text-[#240701] text-xs font-black">
                        {cust.orderCount}{" "}
                        {cust.orderCount === 1 ? "Order" : "Orders"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="rounded-xl bg-[#240701] border border-[#7E2107] p-2.5">
                        <p className="text-[11px] font-bold text-[#FDF0C2]/65 uppercase">
                          Completed
                        </p>
                        <p className="text-lg font-black text-emerald-400">
                          {cust.completedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#240701] border border-[#7E2107] p-2.5">
                        <p className="text-[11px] font-bold text-[#FDF0C2]/65 uppercase">
                          Total Spent
                        </p>
                        <p className="text-lg font-black text-[#FDD90C]">
                          ₹{cust.totalSpent}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#FDF0C2]/65">
                      Last order:{" "}
                      {new Date(cust.lastOrderAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "PRODUCTS" && (
          <ProductManager menus={menus} products={products} />
        )}

        {activeTab === "KITCHEN" && <KitchenBoard embeddedInAdmin />}

        {activeTab === "CUSTOMER" && (
          <section className="space-y-5">
            <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/45 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#FAB20A]">
                  Live Customer Mobile View
                </h2>
                <p className="text-sm text-[#FDF0C2]/80">
                  Preview the exact mobile screen customers see after scanning
                  any table QR code.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {(["1", "2", "3", "4"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPreviewTable(t)}
                    className={`px-4 py-2 rounded-xl text-sm font-extrabold border ${
                      previewTable === t
                        ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                        : "bg-[#240701] text-[#FDF0C2] border-[#7E2107]"
                    }`}
                  >
                    Table {t}
                  </button>
                ))}
                <a
                  href={`/order?table=${previewTable}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#F632AB] text-[#FCF9EE] text-sm font-extrabold flex items-center gap-1.5"
                >
                  Open
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="flex justify-center">
              <div className="w-full max-w-[410px] h-[780px] rounded-[2.5rem] border-[6px] border-[#FAB20A]/75 bg-[#240701] overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.75)]">
                <iframe
                  key={previewTable}
                  src={`/order?table=${previewTable}`}
                  title={`Customer Table ${previewTable} Preview`}
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          </section>
        )}

        {activeTab === "STAFF" && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateStaff}
              className="lg:col-span-5 rounded-3xl bg-[#320C03] border-2 border-[#FAB20A]/60 p-6 space-y-4 h-fit"
            >
              <div>
                <h2 className="text-lg font-black text-[#FAB20A]">
                  Create Kitchen Staff ID
                </h2>
                <p className="text-sm text-[#FDF0C2]/80 mt-0.5">
                  Staff enter this Staff ID and Passcode on{" "}
                  <code>/kitchen</code> to access the live kitchen screen.
                </p>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Staff ID
                </label>
                <input
                  type="text"
                  required
                  value={newStaffId}
                  onChange={(e) => setNewStaffId(e.target.value.toUpperCase())}
                  placeholder="HW-K01"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base font-mono font-bold text-[#FDD90C] uppercase outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Staff Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g. Ravi Kumar"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Login Passcode (4–8 Digits) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={8}
                  value={newStaffPasscode}
                  onChange={(e) =>
                    setNewStaffPasscode(e.target.value.replace(/\s/g, ""))
                  }
                  placeholder="e.g. 2580"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base font-mono font-bold text-[#FDD90C] tracking-widest outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Contact Mobile (Optional)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={newStaffPhone}
                  onChange={(e) =>
                    setNewStaffPhone(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="Optional phone number"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base font-mono text-[#FCF9EE] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#FDF0C2] mb-1.5">
                  Role
                </label>
                <input
                  type="text"
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                  placeholder="Kitchen Chef / Counter"
                  className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base text-[#FCF9EE] outline-none"
                />
              </div>

              {staffMsg && (
                <p className="rounded-xl bg-[#240701] border border-[#FAB20A]/55 p-3 text-sm font-semibold text-[#FAE383]">
                  {staffMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={savingStaff}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FFE033] to-[#FAB20A] text-[#240701] font-black text-base flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
              >
                <Plus className="w-5 h-5" />
                {savingStaff ? "Saving..." : "Assign Staff ID"}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#FAB20A]">
                Registered Kitchen Staff ({staffList.length})
              </h3>

              {staffList.length === 0 ? (
                <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-10 text-center text-base text-[#FDF0C2]/80">
                  No Kitchen Staff IDs created yet. Add your first staff member
                  on the left.
                </div>
              ) : (
                staffList.map((staff) => (
                  <div
                    key={staff.id}
                    className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="px-3 py-1 rounded-lg bg-[#FAB20A] text-[#240701] text-sm font-mono font-black">
                          {staff.staffId}
                        </span>
                        <span className="text-base font-extrabold text-[#FCF9EE]">
                          {staff.name}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            staff.isActive
                              ? "bg-emerald-950 text-emerald-300 border border-emerald-500/50"
                              : "bg-[#D10D1F]/25 text-red-300 border border-[#D10D1F]"
                          }`}
                        >
                          {staff.isActive ? "ACTIVE" : "DISABLED"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#FDF0C2]/80">
                        {staff.role} • Passcode:{" "}
                        <span className="font-mono font-bold text-[#FDD90C]">
                          {staff.passcode}
                        </span>
                        {staff.phoneNumber && (
                          <>
                            {" "}• Phone:{" "}
                            <span className="font-mono text-[#F496BB]">
                              {staff.phoneNumber}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          toggleStaffActive(staff.staffId, !staff.isActive)
                        }
                        className="px-4 py-2.5 rounded-xl bg-[#240701] border border-[#FAB20A]/65 text-sm font-bold text-[#FAB20A] flex items-center gap-1.5"
                      >
                        <Power className="w-4 h-4" />
                        {staff.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeKitchenStaff(staff.staffId)}
                        className="p-2.5 rounded-xl bg-[#240701] border border-[#D10D1F]/70 text-[#D10D1F]"
                        aria-label="Delete staff"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {activeTab === "QRS" && <TableQRManager />}

        {activeTab === "REVIEWS" && (
          <section className="space-y-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#FAB20A]">
              Customer Reviews Live on Menu ({reviews.length})
            </h2>

            {reviews.length === 0 ? (
              <div className="rounded-2xl bg-[#320C03] border border-[#7E2107] p-10 text-center text-base text-[#FDF0C2]/80">
                No customer reviews yet. Reviews appear automatically once
                customers rate their items after order collection.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/40 p-5 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base font-extrabold text-[#FAB20A]">
                          {rev.itemName}
                        </span>
                        <span className="flex items-center gap-0.5">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star
                              key={i}
                              className="w-4 h-4 fill-[#FDD90C] text-[#FDD90C]"
                            />
                          ))}
                        </span>
                      </div>
                      <p className="text-sm text-[#FCF9EE]">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                      <p className="text-xs text-[#FDF0C2]/75">
                        By {rev.customerName} ({rev.mobileNumber}) • Order{" "}
                        <span className="font-mono">{rev.orderCode}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteReview(rev.id)}
                      className="p-2.5 rounded-xl bg-[#240701] border border-[#D10D1F]/65 text-[#D10D1F] shrink-0"
                      aria-label="Delete review"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <OtpAuthGate mode="admin">
      {({ user, handleSignOut }) => (
        <AdminDashboard
          adminEmail={user?.email || "Admin"}
          onSignOut={handleSignOut}
        />
      )}
    </OtpAuthGate>
  );
}
