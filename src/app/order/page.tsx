"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  ShoppingBag,
  Sparkles,
  ReceiptText,
  X,
  Loader2,
  Phone,
  User,
  Award,
  ArrowRight,
} from "lucide-react";
import {
  CartItem,
  CustomerSession,
  ItemReview,
  MenuGroup,
  MenuItem,
  Order,
  TableId,
} from "@/types";
import {
  getProductPricing,
  lookupCustomerByMobile,
  subscribeToAllReviews,
  subscribeToCustomerOrders,
  subscribeToMenus,
  subscribeToProducts,
} from "@/lib/orders";
import CartDrawer, { CUSTOMER_SESSION_KEY } from "@/components/CartDrawer";
import ItemMediaModal from "@/components/ItemMediaModal";
import CustomerItemCard from "@/components/CustomerItemCard";

function parseTable(raw: string | null): TableId {
  if (raw === "1" || raw === "2" || raw === "3" || raw === "4") return raw;
  return "takeaway";
}

function OrderMenuContent() {
  const searchParams = useSearchParams();
  const tableNumber = parseTable(searchParams.get("table"));

  const [menus, setMenus] = useState<MenuGroup[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [activeMenuId, setActiveMenuId] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [galleryState, setGalleryState] = useState<{
    item: MenuItem;
    tab: "photos" | "videos";
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [reviews, setReviews] = useState<ItemReview[]>([]);
  const [expandedReviewItemId, setExpandedReviewItemId] = useState<
    string | null
  >(null);

  // Customer QR Greeting & Mobile Check-in State
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [welcomeMobile, setWelcomeMobile] = useState("");
  const [welcomeName, setWelcomeName] = useState("");
  const [checkingMobile, setCheckingMobile] = useState(false);
  const [welcomeGreeting, setWelcomeGreeting] = useState<{
    orderCount: number;
    customerName: string | null;
  } | null>(null);
  const [welcomeError, setWelcomeError] = useState("");

  const [myOrders, setMyOrders] = useState<Order[]>([]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const u1 = subscribeToMenus((allMenus) => {
      setMenus(allMenus.filter((m) => m.isActive));
    });
    const u2 = subscribeToProducts((items) => {
      setMenuItems(items);
      setLoadingMenu(false);
    });
    const u3 = subscribeToAllReviews(setReviews);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  useEffect(() => {
    if (menus.length === 0) {
      setActiveMenuId("");
      return;
    }
    if (!activeMenuId || !menus.some((m) => m.id === activeMenuId)) {
      setActiveMenuId(menus[0].id);
    }
  }, [menus, activeMenuId]);

  // Restore saved customer session or prompt for mobile check-in on QR scan
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CUSTOMER_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CustomerSession;
        if (parsed.mobileNumber) {
          setSession(parsed);
          return;
        }
      }
      setShowWelcomeModal(true);
    } catch {
      setShowWelcomeModal(true);
    }
  }, []);

  // Subscribe to customer's orders for live order count greeting
  useEffect(() => {
    if (!session?.mobileNumber) {
      setMyOrders([]);
      return;
    }
    const unsub = subscribeToCustomerOrders(session.mobileNumber, setMyOrders);
    return () => unsub();
  }, [session?.mobileNumber]);

  // Live lookup as customer types their 10-digit mobile number in QR welcome modal
  useEffect(() => {
    const clean = welcomeMobile.replace(/\D/g, "");
    if (!showWelcomeModal || !/^[6-9]\d{9}$/.test(clean)) {
      setWelcomeGreeting(null);
      return;
    }

    let cancelled = false;
    setCheckingMobile(true);
    setWelcomeError("");

    lookupCustomerByMobile(clean)
      .then((res) => {
        if (cancelled) return;
        setWelcomeGreeting({
          orderCount: res.orderCount,
          customerName: res.customerName,
        });
        if (res.customerName) {
          setWelcomeName(res.customerName);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingMobile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [welcomeMobile, showWelcomeModal]);

  const validCustomerOrderCount = useMemo(
    () => myOrders.filter((o) => o.status !== "CANCELLED").length,
    [myOrders]
  );

  const handleConfirmWelcome = (e: React.FormEvent) => {
    e.preventDefault();
    setWelcomeError("");
    const cleanMobile = welcomeMobile.replace(/\D/g, "");
    const cleanName = (
      welcomeName.trim() ||
      welcomeGreeting?.customerName ||
      ""
    ).trim();

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setWelcomeError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (cleanName.length < 2) {
      setWelcomeError("Please enter your name so we can greet you.");
      return;
    }

    const nextSession: CustomerSession = {
      customerName: cleanName,
      mobileNumber: cleanMobile,
    };
    try {
      localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // ignore
    }
    setSession(nextSession);
    setShowWelcomeModal(false);
  };

  const openChangeMobileModal = () => {
    setWelcomeMobile(session?.mobileNumber || "");
    setWelcomeName(session?.customerName || "");
    setWelcomeError("");
    setShowWelcomeModal(true);
  };

  const activeMenu = useMemo(
    () => menus.find((m) => m.id === activeMenuId) || null,
    [menus, activeMenuId]
  );

  const activeMenuIds = useMemo(
    () => new Set(menus.map((m) => m.id)),
    [menus]
  );

  const reviewsByItem = useMemo(() => {
    const map = new Map<string, ItemReview[]>();
    reviews.forEach((rev) => {
      const existing = map.get(rev.itemId) || [];
      existing.push(rev);
      map.set(rev.itemId, existing);
    });
    return map;
  }, [reviews]);

  const currentMenuItems = useMemo(
    () => menuItems.filter((m) => m.menuId === activeMenuId),
    [menuItems, activeMenuId]
  );

  const categories = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    (activeMenu?.sections || []).forEach((sec) => {
      if (
        !seen.has(sec) &&
        currentMenuItems.some((item) => item.category === sec)
      ) {
        seen.add(sec);
        ordered.push(sec);
      }
    });
    currentMenuItems.forEach((item) => {
      if (!seen.has(item.category)) {
        seen.add(item.category);
        ordered.push(item.category);
      }
    });
    return ordered;
  }, [activeMenu, currentMenuItems]);

  const groupedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const source = q
      ? menuItems.filter(
          (m) =>
            activeMenuIds.has(m.menuId) &&
            (m.name.toLowerCase().includes(q) ||
              m.category.toLowerCase().includes(q) ||
              (m.description && m.description.toLowerCase().includes(q)))
        )
      : currentMenuItems.filter(
          (m) => activeCategory === "ALL" || m.category === activeCategory
        );

    const groups = new Map<string, MenuItem[]>();
    if (!q) {
      categories.forEach((cat) => {
        if (activeCategory === "ALL" || activeCategory === cat) {
          groups.set(cat, []);
        }
      });
    }

    source.forEach((item) => {
      const list = groups.get(item.category) || [];
      list.push(item);
      groups.set(item.category, list);
    });

    return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
  }, [
    menuItems,
    activeMenuIds,
    currentMenuItems,
    activeCategory,
    searchQuery,
    categories,
  ]);

  const getQty = (itemId: string) =>
    cart.find((c) => c.item.id === itemId)?.quantity ?? 0;

  const updateCart = (item: MenuItem, delta: number) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (!existing && delta > 0) {
        return [...prev, { item, quantity: 1 }];
      }
      if (!existing) return prev;

      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((c) => c.item.id !== item.id);
      }
      return prev.map((c) =>
        c.item.id === item.id ? { ...c, item, quantity: nextQty } : c
      );
    });
  };

  const updateCartById = (itemId: string, delta: number) => {
    const target = cart.find((c) => c.item.id === itemId);
    if (target) updateCart(target.item, delta);
  };

  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const totalPrice = cart.reduce((sum, c) => {
    const pricing = getProductPricing(c.item, now);
    return sum + pricing.effectivePrice * c.quantity;
  }, 0);

  return (
    <div className="min-h-dvh bg-[#240701] text-[#FCF9EE] max-w-md mx-auto pb-28">
      <header className="sticky top-0 z-30 bg-[#240701]/95 backdrop-blur-md border-b border-[#F5CA49]/35 px-4 pt-3 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-11 h-11 rounded-full border-2 border-[#FAB20A] overflow-hidden shrink-0 bg-[#320C03]">
              <Image
                src="/images/logo.png"
                alt="Harsha Waffles"
                fill
                className="object-cover"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-[#FAB20A] truncate">
                HARSHA WAFFLES
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F632AB]">
                &amp; ICE CREAMS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {myOrders.length > 0 && (
              <Link
                href={`/ticket?id=${myOrders[0].id}`}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#320C03] border border-[#F632AB]/75 text-[11px] font-bold text-[#F496BB] active:scale-95"
              >
                <ReceiptText className="w-3.5 h-3.5 text-[#F632AB]" />
                Orders ({myOrders.length})
              </Link>
            )}
            <span className="px-3 py-1.5 rounded-full bg-[#FAB20A] text-[#240701] text-xs font-extrabold shadow-sm">
              {tableNumber === "takeaway"
                ? "TAKEAWAY"
                : `TABLE ${tableNumber}`}
            </span>
          </div>
        </div>

        {/* Personalized Customer Greeting Banner */}
        {session ? (
          <div className="mt-2.5 rounded-xl bg-gradient-to-r from-[#3E1004] via-[#470B2A] to-[#3E1004] border border-[#FAB20A]/55 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-4 h-4 text-[#FDD90C] shrink-0" />
              <p className="text-xs font-bold text-[#FCF9EE] truncate">
                {validCustomerOrderCount > 0 ? (
                  <>
                    Welcome back,{" "}
                    <span className="text-[#FDD90C]">
                      {session.customerName}
                    </span>
                    !{" "}
                    <span className="text-[#FF9BD9]">
                      {validCustomerOrderCount}{" "}
                      {validCustomerOrderCount === 1 ? "order" : "orders"} with
                      us
                    </span>
                  </>
                ) : (
                  <>
                    Welcome,{" "}
                    <span className="text-[#FDD90C]">
                      {session.customerName}
                    </span>
                    ! Ready for your{" "}
                    <span className="text-[#FF9BD9]">1st order</span>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={openChangeMobileModal}
              className="text-[10px] font-extrabold text-[#FAE383] underline shrink-0"
            >
              Switch
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openChangeMobileModal}
            className="mt-2.5 w-full rounded-xl bg-[#320C03] border border-[#FAB20A]/55 px-3 py-2 flex items-center justify-between text-xs font-bold text-[#FDD90C]"
          >
            <span className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#F632AB]" />
              Enter mobile number to check your order count
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}

        {menus.length > 1 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-xl bg-[#320C03] border border-[#7E2107]">
            {menus.map((m, idx) => {
              const isSelected = m.id === activeMenuId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveMenuId(m.id);
                    setActiveCategory("ALL");
                    setSearchQuery("");
                  }}
                  className={`flex-1 min-w-fit px-3.5 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide transition ${
                    isSelected
                      ? idx % 2 === 0
                        ? "bg-gradient-to-r from-[#FDD90C] to-[#FAB20A] text-[#240701] shadow"
                        : "bg-gradient-to-r from-[#F632AB] to-[#D10D1F] text-[#FCF9EE] shadow"
                      : "text-[#FDF0C2]/80"
                  }`}
                >
                  {m.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-2.5 relative">
          <Search className="w-4 h-4 text-[#FAB20A]/80 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search waffles, brownie, kunafa, shakes..."
            className="w-full rounded-xl bg-[#320C03] border border-[#7E2107] focus:border-[#FAB20A] pl-9 pr-8 py-2 text-xs text-[#FCF9EE] placeholder:text-[#FDF0C2]/45 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#FDF0C2]/70"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {!searchQuery && categories.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategory("ALL")}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                activeCategory === "ALL"
                  ? "bg-[#FAB20A] text-[#240701] border-[#FDD90C]"
                  : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107]"
              }`}
            >
              All ({categories.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                  activeCategory === cat
                    ? "bg-[#F632AB] text-[#FCF9EE] border-[#F496BB]"
                    : "bg-[#320C03] text-[#FDF0C2] border-[#7E2107]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="px-4 pt-4 space-y-6">
        {activeMenu?.subtitle && !searchQuery && (
          <p className="text-center text-[11px] font-bold uppercase tracking-widest text-[#FAE383]/85">
            {activeMenu.subtitle}
          </p>
        )}

        {loadingMenu ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#FAB20A]">
            <Loader2 className="w-6 h-6 animate-spin" />
            <p className="text-xs font-bold">Loading live menu...</p>
          </div>
        ) : groupedItems.length === 0 ? (
          <div className="rounded-2xl bg-[#320C03] border border-[#F5CA49]/35 p-8 text-center space-y-2">
            <p className="text-sm font-extrabold text-[#FAB20A]">
              {searchQuery
                ? `No items found for "${searchQuery}"`
                : "Menu items coming right up"}
            </p>
            <p className="text-xs text-[#FDF0C2]/70">
              {searchQuery
                ? "Try searching another flavor or section."
                : "Menus and items added in Admin will appear here live."}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="mt-2 px-4 py-2 rounded-xl bg-[#FAB20A] text-[#240701] text-xs font-extrabold"
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (
          groupedItems.map(([categoryName, items]) => (
            <section
              key={categoryName}
              className="rounded-2xl bg-[#2C0902] border-[1.5px] border-[#F5CA49]/55 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            >
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#FAB20A] via-[#E5830F] to-[#7E2107] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#240701]" />
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#240701]">
                    {categoryName}
                  </h2>
                </div>
                <span className="text-[10px] font-bold text-[#FCF9EE]/90 bg-[#240701]/45 px-2 py-0.5 rounded-full">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="p-3 space-y-4">
                {items.map((item) => (
                  <CustomerItemCard
                    key={item.id}
                    item={item}
                    qty={getQty(item.id)}
                    now={now}
                    itemReviews={reviewsByItem.get(item.id) || []}
                    isReviewsExpanded={expandedReviewItemId === item.id}
                    onToggleReviews={() =>
                      setExpandedReviewItemId((prev) =>
                        prev === item.id ? null : item.id
                      )
                    }
                    onUpdateCart={updateCart}
                    onOpenMedia={(target, tab) =>
                      setGalleryState({ item: target, tab })
                    }
                  />
                ))}
              </div>
            </section>
          ))
        )}

        <div className="pt-2 pb-4 text-center text-[11px] text-[#FAE383]/70 font-semibold tracking-wide">
          Fresh Ingredients • Made with Love • Happiness in Every Bite
        </div>
      </main>

      {totalCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 px-4 pb-safe pt-2 bg-gradient-to-t from-[#240701] via-[#240701]/95 to-transparent max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] flex items-center justify-between shadow-[0_8px_30px_rgba(250,178,10,0.4)] active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[#240701] text-[#FDD90C] text-xs font-black flex items-center justify-center">
                {totalCount}
              </span>
              <div className="text-left leading-tight">
                <p className="text-xs font-extrabold uppercase tracking-wide">
                  {totalCount === 1
                    ? "1 Item Added"
                    : `${totalCount} Items Added`}
                </p>
                <p className="text-[11px] font-bold opacity-85">
                  Total ₹{totalPrice}
                </p>
              </div>
            </div>

            <span className="flex items-center gap-1.5 text-sm font-black">
              <ShoppingBag className="w-4 h-4" />
              Proceed
            </span>
          </button>
        </div>
      )}

      {/* QR Scan Customer Check-in & Order Count Greeting Modal */}
      {showWelcomeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center px-4">
          <form
            onSubmit={handleConfirmWelcome}
            className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#3A0E03] to-[#240701] border-2 border-[#FAB20A] p-6 shadow-2xl space-y-4"
          >
            <div className="flex flex-col items-center text-center">
              <div className="relative w-16 h-16 rounded-full border-2 border-[#FAB20A] overflow-hidden mb-2.5">
                <Image
                  src="/images/logo.png"
                  alt="Harsha Waffles"
                  fill
                  className="object-cover"
                />
              </div>
              <span className="px-3 py-0.5 rounded-full bg-[#FAB20A] text-[#240701] text-[10px] font-black uppercase tracking-wider">
                {tableNumber === "takeaway"
                  ? "Counter / Takeaway"
                  : `Table ${tableNumber}`}
              </span>
              <h2 className="mt-2.5 text-lg font-black text-[#FDD90C]">
                Welcome to Harsha Waffles
              </h2>
              <p className="mt-1 text-xs text-[#FDF0C2]/80">
                Enter your WhatsApp mobile number to check your orders with us
                and receive your order receipt.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#FDF0C2] mb-1">
                WhatsApp Mobile Number *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#F632AB] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  autoFocus
                  required
                  maxLength={10}
                  value={welcomeMobile}
                  onChange={(e) =>
                    setWelcomeMobile(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl bg-[#1A0400] border border-[#FAB20A]/70 focus:border-[#FDD90C] pl-10 pr-3.5 py-3 text-sm font-mono font-bold text-[#FCF9EE] tracking-wider outline-none"
                />
              </div>
            </div>

            {checkingMobile && (
              <div className="rounded-xl bg-[#240701] border border-[#FAB20A]/40 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#FAE383]">
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking your visits with Harsha Waffles...
              </div>
            )}

            {!checkingMobile && welcomeGreeting && (
              <div className="rounded-2xl bg-gradient-to-r from-[#FAB20A]/25 via-[#F632AB]/20 to-[#FAB20A]/25 border border-[#FDD90C] p-3.5 text-center space-y-1">
                <p className="text-sm font-black text-[#FDD90C]">
                  {welcomeGreeting.orderCount > 0
                    ? `Welcome back${
                        welcomeGreeting.customerName
                          ? `, ${welcomeGreeting.customerName}`
                          : ""
                      }!`
                    : "Welcome to Harsha Waffles!"}
                </p>
                <p className="text-xs font-semibold text-[#FCF9EE]">
                  {welcomeGreeting.orderCount > 0 ? (
                    <>
                      You have placed{" "}
                      <strong className="text-[#FF9BD9]">
                        {welcomeGreeting.orderCount}{" "}
                        {welcomeGreeting.orderCount === 1 ? "order" : "orders"}
                      </strong>{" "}
                      with us. Thank you for coming back!
                    </>
                  ) : (
                    <>
                      We&apos;re excited to serve your{" "}
                      <strong className="text-[#FF9BD9]">1st order</strong> with
                      us!
                    </>
                  )}
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#FDF0C2] mb-1">
                Your Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#FAB20A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={welcomeName}
                  onChange={(e) => setWelcomeName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl bg-[#1A0400] border border-[#7E2107] focus:border-[#FAB20A] pl-10 pr-3.5 py-3 text-sm text-[#FCF9EE] outline-none"
                />
              </div>
            </div>

            {welcomeError && (
              <p className="text-xs font-bold text-[#FF77C8] text-center">
                {welcomeError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition"
            >
              Start Ordering
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowWelcomeModal(false)}
              className="w-full text-center text-xs font-semibold text-[#FDF0C2]/65 hover:text-[#FCF9EE]"
            >
              Skip &amp; browse menu first
            </button>
          </form>
        </div>
      )}

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        tableNumber={tableNumber}
        cart={cart}
        onUpdateQty={updateCartById}
        onClearCart={() => setCart([])}
      />

      <ItemMediaModal
        key={
          galleryState
            ? `${galleryState.item.id}-${galleryState.tab}`
            : "closed"
        }
        item={galleryState?.item || null}
        initialTab={galleryState?.tab}
        onClose={() => setGalleryState(null)}
      />
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#240701] flex items-center justify-center text-[#FAB20A] font-bold text-sm">
          Loading Harsha Menu...
        </div>
      }
    >
      <OrderMenuContent />
    </Suspense>
  );
}
