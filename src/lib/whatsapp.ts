import { Order } from "@/types";

export function normalizeWhatsAppPhone(mobile: string): string {
  const digits = mobile.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppReceiptText(
  order: Order,
  customerOrderCount?: number
): string {
  const placedAt = new Date(order.createdAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const serviceLabel =
    order.tableNumber === "takeaway"
      ? "Counter / Takeaway"
      : `Table ${order.tableNumber}`;

  const orderTypeLabel =
    order.orderType === "SCHEDULED" && order.scheduledDate
      ? `Scheduled (${order.scheduledDate} • ${order.scheduledTime || ""})`
      : "Immediate (Now)";

  const itemLines = order.items.map((item, idx) => {
    const lineTotal = item.price * item.quantity;
    const noteLine = item.notes ? `\n   _Note: ${item.notes}_` : "";
    return `${idx + 1}. ${item.name} × ${item.quantity} — ₹${lineTotal}${noteLine}`;
  });

  const totalSavings = order.items.reduce((sum, item) => {
    if (item.regularPrice && item.regularPrice > item.price) {
      return sum + (item.regularPrice - item.price) * item.quantity;
    }
    return sum;
  }, 0);

  const count = customerOrderCount || order.customerOrderCount || 1;
  const orderCountLabel =
    count === 1 ? "1st Order with us" : `${count} Orders with us`;

  const statusText =
    order.status === "READY"
      ? "PREPARATION COMPLETE — READY FOR PICKUP"
      : "COMPLETED";

  const lines = [
    "*HARSHA WAFFLES & ICE CREAMS*",
    "_Fresh • Crispy • Made with Love_",
    "━━━━━━━━━━━━━━━━━━━━",
    "*ORDER RECEIPT*",
    "",
    `*Order No:* #${order.orderNumber}`,
    `*Order Code:* ${order.orderCode}`,
    `*Service:* ${serviceLabel}`,
    `*Order Type:* ${orderTypeLabel}`,
    `*Date & Time:* ${placedAt}`,
    "",
    `*Customer:* ${order.customerName}`,
    `*Mobile:* ${order.mobileNumber}`,
    `*Loyalty:* ${orderCountLabel}`,
    "",
    "━━━━━━━━━━━━━━━━━━━━",
    "*ITEMS ORDERED*",
    ...itemLines,
    "━━━━━━━━━━━━━━━━━━━━",
    ...(totalSavings > 0 ? [`*Offer Savings:* ₹${totalSavings}`] : []),
    `*GRAND TOTAL: ₹${order.totalAmount}*`,
    `*Status:* ${statusText}`,
    "",
    "Thank you for ordering with Harsha Waffles!",
    "Happiness in every bite. See you again soon!",
  ];

  return lines.join("\n");
}

export function buildWhatsAppReceiptUrl(
  order: Order,
  customerOrderCount?: number
): string {
  const phone = normalizeWhatsAppPhone(order.mobileNumber);
  const text = buildWhatsAppReceiptText(order, customerOrderCount);
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
