import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  CustomerProfile,
  ItemReview,
  KitchenStaff,
  MenuGroup,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  ProductVideo,
  TableId,
} from "@/types";

export function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getNext7DaysIST(): { value: string; label: string; short: string }[] {
  const days: { value: string; label: string; short: string }[] = [];
  const now = new Date();

  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const value = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);

    const dayName = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(d);

    days.push({
      value,
      label: i === 0 ? `Today (${dayName})` : i === 1 ? `Tomorrow (${dayName})` : dayName,
      short: i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayName,
    });
  }

  return days;
}

export const SCHEDULE_TIME_SLOTS = [
  "11:00 AM",
  "11:30 AM",
  "12:00 PM",
  "12:30 PM",
  "01:00 PM",
  "01:30 PM",
  "02:00 PM",
  "02:30 PM",
  "03:00 PM",
  "03:30 PM",
  "04:00 PM",
  "04:30 PM",
  "05:00 PM",
  "05:30 PM",
  "06:00 PM",
  "06:30 PM",
  "07:00 PM",
  "07:30 PM",
  "08:00 PM",
  "08:30 PM",
  "09:00 PM",
  "09:30 PM",
  "10:00 PM",
  "10:30 PM",
];

// ==========================================
// DYNAMIC MENUS & SECTIONS
// ==========================================

export async function saveMenuGroup(input: {
  id?: string;
  name: string;
  subtitle?: string;
  sections?: string[];
  sortOrder?: number;
  isActive?: boolean;
}): Promise<string> {
  const now = Date.now();
  const cleanName = input.name.trim();
  const cleanSections = Array.from(
    new Set((input.sections || []).map((s) => s.trim()).filter(Boolean))
  );

  if (input.id) {
    const ref = doc(db, "menus", input.id);
    await updateDoc(ref, {
      name: cleanName,
      subtitle: input.subtitle?.trim() ? input.subtitle.trim() : deleteField(),
      ...(input.sections ? { sections: cleanSections } : {}),
      ...(typeof input.sortOrder === "number"
        ? { sortOrder: input.sortOrder }
        : {}),
      ...(typeof input.isActive === "boolean"
        ? { isActive: input.isActive }
        : {}),
      updatedAt: now,
    });
    return input.id;
  }

  const payload: Record<string, unknown> = {
    name: cleanName,
    sections: cleanSections,
    sortOrder: input.sortOrder ?? 100,
    isActive: input.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
  if (input.subtitle?.trim()) payload.subtitle = input.subtitle.trim();

  const created = await addDoc(collection(db, "menus"), payload);
  return created.id;
}

export async function addSectionToMenu(
  menuId: string,
  sectionName: string
): Promise<void> {
  const clean = sectionName.trim();
  if (!clean) return;
  await updateDoc(doc(db, "menus", menuId), {
    sections: arrayUnion(clean),
    updatedAt: Date.now(),
  });
}

export async function removeSectionFromMenu(
  menuId: string,
  sectionName: string
): Promise<void> {
  await updateDoc(doc(db, "menus", menuId), {
    sections: arrayRemove(sectionName),
    updatedAt: Date.now(),
  });
}

export async function toggleMenuActive(
  menuId: string,
  isActive: boolean
): Promise<void> {
  await updateDoc(doc(db, "menus", menuId), {
    isActive,
    updatedAt: Date.now(),
  });
}

export async function deleteMenuGroup(menuId: string): Promise<void> {
  const batch = writeBatch(db);
  const q = query(collection(db, "products"), where("menuId", "==", menuId));
  const prodSnap = await getDocs(q);
  prodSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "menus", menuId));
  await batch.commit();
}

export function subscribeToMenus(
  callback: (menus: MenuGroup[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "menus"), (snap) => {
    const menus: MenuGroup[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MenuGroup, "id">),
    }));
    menus.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return (a.createdAt ?? 0) - (b.createdAt ?? 0);
    });
    callback(menus);
  });
}

// ==========================================
// DYNAMIC PRODUCTS, MEDIA & TIMED OFFERS
// ==========================================

export function getItemImages(item: MenuItem): string[] {
  if (item.images && item.images.length > 0) return item.images;
  if (item.imageUrl) return [item.imageUrl];
  return [];
}

export function getProductPricing(
  item: MenuItem,
  now: number = Date.now()
): {
  effectivePrice: number;
  hasActiveOffer: boolean;
  offerStatus: "NONE" | "UPCOMING" | "ACTIVE" | "EXPIRED";
  discountAmount: number;
  discountPercent: number;
  timeLeftLabel: string | null;
} {
  const hasValidOfferPrice =
    typeof item.offerPrice === "number" &&
    item.offerPrice > 0 &&
    item.offerPrice < item.price;

  if (!hasValidOfferPrice || !item.offerPrice) {
    return {
      effectivePrice: item.price,
      hasActiveOffer: false,
      offerStatus: "NONE",
      discountAmount: 0,
      discountPercent: 0,
      timeLeftLabel: null,
    };
  }

  if (item.offerStartAt && now < item.offerStartAt) {
    return {
      effectivePrice: item.price,
      hasActiveOffer: false,
      offerStatus: "UPCOMING",
      discountAmount: item.price - item.offerPrice,
      discountPercent: Math.round(((item.price - item.offerPrice) / item.price) * 100),
      timeLeftLabel: null,
    };
  }

  if (item.offerEndAt && now > item.offerEndAt) {
    return {
      effectivePrice: item.price,
      hasActiveOffer: false,
      offerStatus: "EXPIRED",
      discountAmount: 0,
      discountPercent: 0,
      timeLeftLabel: null,
    };
  }

  const discountAmount = item.price - item.offerPrice;
  const discountPercent = Math.round((discountAmount / item.price) * 100);

  let timeLeftLabel: string | null = null;
  if (item.offerEndAt) {
    const diffMs = Math.max(0, item.offerEndAt - now);
    const totalMins = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMins / (60 * 24));
    const hours = Math.floor((totalMins % (60 * 24)) / 60);
    const mins = totalMins % 60;
    if (days > 0) {
      timeLeftLabel = `${days}d ${hours}h left`;
    } else if (hours > 0) {
      timeLeftLabel = `${hours}h ${mins}m left`;
    } else {
      timeLeftLabel = `${Math.max(1, mins)}m left`;
    }
  }

  return {
    effectivePrice: item.offerPrice,
    hasActiveOffer: true,
    offerStatus: "ACTIVE",
    discountAmount,
    discountPercent,
    timeLeftLabel,
  };
}

export interface ProductInput {
  id?: string;
  menuId: string;
  menuName: string;
  category: string;
  name: string;
  description?: string;
  price: number;
  offerPrice?: number | null;
  offerStartAt?: number | null;
  offerEndAt?: number | null;
  images?: string[];
  videos?: ProductVideo[];
  isAvailable: boolean;
  sortOrder?: number;
}

export async function saveProduct(input: ProductInput): Promise<void> {
  const now = Date.now();
  const cleanCategory = input.category.trim();
  const cleanImages = (input.images || []).map((u) => u.trim()).filter(Boolean).slice(0, 10);
  const cleanVideos = (input.videos || []).filter((v) => v.url?.trim()).slice(0, 10);
  const coverUrl = cleanImages[0] || null;

  if (input.menuId && cleanCategory) {
    await updateDoc(doc(db, "menus", input.menuId), {
      sections: arrayUnion(cleanCategory),
      updatedAt: now,
    }).catch(() => {
      // ignore if menu missing
    });
  }

  if (input.id) {
    const ref = doc(db, "products", input.id);
    await updateDoc(ref, {
      menuId: input.menuId,
      menuName: input.menuName.trim(),
      category: cleanCategory,
      name: input.name.trim(),
      description: input.description?.trim()
        ? input.description.trim()
        : deleteField(),
      price: Number(input.price),
      offerPrice:
        input.offerPrice && input.offerPrice > 0
          ? Number(input.offerPrice)
          : deleteField(),
      offerStartAt: input.offerStartAt ? input.offerStartAt : deleteField(),
      offerEndAt: input.offerEndAt ? input.offerEndAt : deleteField(),
      imageUrl: coverUrl ? coverUrl : deleteField(),
      images: cleanImages.length > 0 ? cleanImages : deleteField(),
      videos: cleanVideos.length > 0 ? cleanVideos : deleteField(),
      isAvailable: input.isAvailable,
      sortOrder: input.sortOrder ?? 100,
      updatedAt: now,
    });
    return;
  }

  const payload: Record<string, unknown> = {
    menuId: input.menuId,
    menuName: input.menuName.trim(),
    category: cleanCategory,
    name: input.name.trim(),
    price: Number(input.price),
    isAvailable: input.isAvailable,
    sortOrder: input.sortOrder ?? 100,
    createdAt: now,
    updatedAt: now,
  };

  if (input.description?.trim()) payload.description = input.description.trim();
  if (input.offerPrice && input.offerPrice > 0) {
    payload.offerPrice = Number(input.offerPrice);
  }
  if (input.offerStartAt) payload.offerStartAt = input.offerStartAt;
  if (input.offerEndAt) payload.offerEndAt = input.offerEndAt;
  if (coverUrl) payload.imageUrl = coverUrl;
  if (cleanImages.length > 0) payload.images = cleanImages;
  if (cleanVideos.length > 0) payload.videos = cleanVideos;

  await addDoc(collection(db, "products"), payload);
}

export async function toggleProductAvailability(
  productId: string,
  isAvailable: boolean
): Promise<void> {
  await updateDoc(doc(db, "products", productId), {
    isAvailable,
    updatedAt: Date.now(),
  });
}

export async function deleteProduct(productId: string): Promise<void> {
  await deleteDoc(doc(db, "products", productId));
}

export function subscribeToProducts(
  callback: (items: MenuItem[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "products"), (snap) => {
    const items: MenuItem[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MenuItem, "id">),
    }));
    items.sort((a, b) => {
      if ((a.sortOrder ?? 100) !== (b.sortOrder ?? 100)) {
        return (a.sortOrder ?? 100) - (b.sortOrder ?? 100);
      }
      return (a.createdAt ?? 0) - (b.createdAt ?? 0);
    });
    callback(items);
  });
}

// ==========================================
// CUSTOMERS (Saved Mobile Numbers & Order Counts)
// ==========================================

export async function lookupCustomerByMobile(
  mobileNumber: string
): Promise<{
  mobileNumber: string;
  customerName: string | null;
  orderCount: number;
  completedCount: number;
}> {
  const cleanMobile = mobileNumber.replace(/\D/g, "");
  if (cleanMobile.length !== 10) {
    return {
      mobileNumber: cleanMobile,
      customerName: null,
      orderCount: 0,
      completedCount: 0,
    };
  }

  // Count directly from orders so even historical orders are always accurate
  const ordersSnap = await getDocs(
    query(collection(db, "orders"), where("mobileNumber", "==", cleanMobile))
  );
  const validOrders = ordersSnap.docs
    .map((d) => d.data() as Omit<Order, "id">)
    .filter((o) => o.status !== "CANCELLED");

  validOrders.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  const orderCountFromOrders = validOrders.length;
  const completedCountFromOrders = validOrders.filter(
    (o) => o.status === "COMPLETED"
  ).length;

  let savedName: string | null = validOrders[0]?.customerName || null;
  let savedOrderCount = orderCountFromOrders;
  let savedCompletedCount = completedCountFromOrders;

  try {
    const custSnap = await getDoc(doc(db, "customers", cleanMobile));
    if (custSnap.exists()) {
      const data = custSnap.data() as Omit<CustomerProfile, "id">;
      if (!savedName && data.customerName) savedName = data.customerName;
      savedOrderCount = Math.max(savedOrderCount, data.orderCount || 0);
      savedCompletedCount = Math.max(
        savedCompletedCount,
        data.completedCount || 0
      );
    }
  } catch {
    // fallback silently to orders count if customers rule isn't published yet
  }

  return {
    mobileNumber: cleanMobile,
    customerName: savedName,
    orderCount: savedOrderCount,
    completedCount: savedCompletedCount,
  };
}

export async function syncCustomerProfile(
  mobileNumber: string,
  fallbackName?: string
): Promise<CustomerProfile | null> {
  const cleanMobile = mobileNumber.replace(/\D/g, "");
  if (cleanMobile.length !== 10) return null;

  const ordersSnap = await getDocs(
    query(collection(db, "orders"), where("mobileNumber", "==", cleanMobile))
  );
  const validOrders = ordersSnap.docs
    .map((d) => d.data() as Omit<Order, "id">)
    .filter((o) => o.status !== "CANCELLED");

  validOrders.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  const now = Date.now();
  const profile: Omit<CustomerProfile, "id"> = {
    mobileNumber: cleanMobile,
    customerName:
      validOrders[0]?.customerName || fallbackName?.trim() || "Customer",
    orderCount: validOrders.length,
    completedCount: validOrders.filter((o) => o.status === "COMPLETED").length,
    totalSpent: validOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    lastOrderAt: validOrders[0]?.createdAt || now,
    createdAt: validOrders[validOrders.length - 1]?.createdAt || now,
  };

  try {
    await setDoc(doc(db, "customers", cleanMobile), profile, { merge: true });
  } catch (err) {
    console.warn("Could not write to customers collection:", err);
  }

  return { id: cleanMobile, ...profile };
}

export function subscribeToCustomers(
  callback: (customers: CustomerProfile[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, "customers"),
    (snap) => {
      const list: CustomerProfile[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CustomerProfile, "id">),
      }));
      list.sort((a, b) => (b.lastOrderAt ?? 0) - (a.lastOrderAt ?? 0));
      callback(list);
    },
    () => {
      callback([]);
    }
  );
}

// ==========================================
// ORDERS
// ==========================================

export interface PlaceOrderInput {
  tableNumber: TableId;
  customerName: string;
  mobileNumber: string;
  orderType: OrderType;
  scheduledDate?: string;
  scheduledTime?: string;
  items: OrderItem[];
  totalAmount: number;
}

export async function placeOrder(
  input: PlaceOrderInput
): Promise<{
  orderId: string;
  orderNumber: number;
  orderCode: string;
  customerOrderCount: number;
}> {
  const orderDate = getTodayIST();
  const [, month, day] = orderDate.split("-");
  const cleanMobile = input.mobileNumber.replace(/\D/g, "");
  const counterRef = doc(db, "counters", orderDate);
  const newOrderRef = doc(collection(db, "orders"));

  const prevStats = await lookupCustomerByMobile(cleanMobile);
  const nextCustomerOrderCount = prevStats.orderCount + 1;

  const result = await runTransaction(db, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);
    const currentLast = counterSnap.exists()
      ? (counterSnap.data().lastOrderNumber as number)
      : 100;

    const nextOrderNumber = currentLast + 1;
    const orderCode = `HW-${day}${month}-${nextOrderNumber}`;
    const now = Date.now();

    transaction.set(
      counterRef,
      { lastOrderNumber: nextOrderNumber, updatedAt: now },
      { merge: true }
    );

    const newOrder: Omit<Order, "id"> = {
      orderNumber: nextOrderNumber,
      orderCode,
      orderDate,
      tableNumber: input.tableNumber,
      customerName: input.customerName.trim(),
      mobileNumber: cleanMobile,
      orderType: input.orderType,
      ...(input.orderType === "SCHEDULED" && input.scheduledDate
        ? { scheduledDate: input.scheduledDate }
        : {}),
      ...(input.orderType === "SCHEDULED" && input.scheduledTime
        ? { scheduledTime: input.scheduledTime }
        : {}),
      items: input.items,
      totalAmount: input.totalAmount,
      status: "NEW",
      customerOrderCount: nextCustomerOrderCount,
      reviewedItemIds: [],
      createdAt: now,
      updatedAt: now,
    };

    transaction.set(newOrderRef, newOrder);
    return { orderNumber: nextOrderNumber, orderCode };
  });

  // Save/update customer mobile record in Firestore
  await syncCustomerProfile(cleanMobile, input.customerName.trim());

  return {
    orderId: newOrderRef.id,
    orderNumber: result.orderNumber,
    orderCode: result.orderCode,
    customerOrderCount: nextCustomerOrderCount,
  };
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  orderMeta?: { mobileNumber: string; customerName: string }
): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(db, "orders", orderId), {
    status,
    ...(status === "COMPLETED" ? { completedAt: now } : {}),
    updatedAt: now,
  });

  if (orderMeta?.mobileNumber) {
    await syncCustomerProfile(orderMeta.mobileNumber, orderMeta.customerName);
  }
}

export async function markOrderReceiptSent(orderId: string): Promise<void> {
  await updateDoc(doc(db, "orders", orderId), {
    receiptSentAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export function subscribeToOrder(
  orderId: string,
  callback: (order: Order | null) => void
): Unsubscribe {
  return onSnapshot(doc(db, "orders", orderId), (snap) => {
    if (!snap.exists()) {
      callback(null);
      return;
    }
    callback({ id: snap.id, ...(snap.data() as Omit<Order, "id">) });
  });
}

export function subscribeToCustomerOrders(
  mobileNumber: string,
  callback: (orders: Order[]) => void
): Unsubscribe {
  const q = query(
    collection(db, "orders"),
    where("mobileNumber", "==", mobileNumber)
  );
  return onSnapshot(q, (snap) => {
    const orders: Order[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Order, "id">),
    }));
    orders.sort((a, b) => b.createdAt - a.createdAt);
    callback(orders);
  });
}

export function subscribeToAllOrders(
  callback: (orders: Order[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "orders"), (snap) => {
    const orders: Order[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Order, "id">),
    }));
    orders.sort((a, b) => b.createdAt - a.createdAt);
    callback(orders);
  });
}

// ==========================================
// REVIEWS
// ==========================================

export async function submitItemReview(input: {
  orderId: string;
  orderCode: string;
  itemId: string;
  itemName: string;
  customerName: string;
  mobileNumber: string;
  rating: number;
  comment: string;
}): Promise<void> {
  await addDoc(collection(db, "reviews"), {
    itemId: input.itemId,
    itemName: input.itemName,
    orderId: input.orderId,
    orderCode: input.orderCode,
    customerName: input.customerName.trim(),
    mobileNumber: input.mobileNumber.trim(),
    rating: input.rating,
    comment: input.comment.trim(),
    createdAt: Date.now(),
  });

  await updateDoc(doc(db, "orders", input.orderId), {
    reviewedItemIds: arrayUnion(input.itemId),
    updatedAt: Date.now(),
  });
}

export function subscribeToAllReviews(
  callback: (reviews: ItemReview[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "reviews"), (snap) => {
    const reviews: ItemReview[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ItemReview, "id">),
    }));
    reviews.sort((a, b) => b.createdAt - a.createdAt);
    callback(reviews);
  });
}

export async function deleteReview(reviewId: string): Promise<void> {
  await deleteDoc(doc(db, "reviews", reviewId));
}

// ==========================================
// KITCHEN STAFF
// ==========================================

export async function upsertKitchenStaff(staff: {
  staffId: string;
  name: string;
  passcode: string;
  phoneNumber?: string;
  role: string;
}): Promise<void> {
  const cleanId = staff.staffId.trim().toUpperCase();
  const payload: Omit<KitchenStaff, "id"> = {
    staffId: cleanId,
    name: staff.name.trim(),
    passcode: staff.passcode.trim(),
    ...(staff.phoneNumber?.trim()
      ? { phoneNumber: staff.phoneNumber.trim() }
      : {}),
    role: staff.role.trim() || "Kitchen Staff",
    isActive: true,
    createdAt: Date.now(),
  };
  await setDoc(doc(db, "staff", cleanId), payload, { merge: true });
}

export async function toggleStaffActive(
  staffId: string,
  isActive: boolean
): Promise<void> {
  await updateDoc(doc(db, "staff", staffId.toUpperCase()), { isActive });
}

export async function removeKitchenStaff(staffId: string): Promise<void> {
  await deleteDoc(doc(db, "staff", staffId.toUpperCase()));
}

export async function getStaffById(
  staffId: string
): Promise<KitchenStaff | null> {
  const cleanId = staffId.trim().toUpperCase();
  const snap = await getDoc(doc(db, "staff", cleanId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<KitchenStaff, "id">) };
}

export function subscribeToKitchenStaff(
  callback: (staffList: KitchenStaff[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "staff"), (snap) => {
    const list: KitchenStaff[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<KitchenStaff, "id">),
    }));
    list.sort((a, b) => a.staffId.localeCompare(b.staffId));
    callback(list);
  });
}
