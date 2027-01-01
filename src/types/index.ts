export type OrderStatus =
  | "NEW"
  | "PREPARING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export type TableId = "1" | "2" | "3" | "4" | "takeaway";
export type OrderType = "NOW" | "SCHEDULED";

export interface ProductVideo {
  url: string;
  duration?: number;
  name?: string;
}

export interface MenuGroup {
  id: string;
  name: string;
  subtitle?: string;
  sections: string[];
  sortOrder: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface MenuItem {
  id: string;
  menuId: string;
  menuName: string;
  category: string;
  name: string;
  description?: string;
  price: number;
  offerPrice?: number;
  offerStartAt?: number;
  offerEndAt?: number;
  imageUrl?: string;
  images?: string[];
  videos?: ProductVideo[];
  isAvailable: boolean;
  sortOrder: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
}

export interface OrderItem {
  itemId: string;
  name: string;
  category: string;
  price: number;
  regularPrice?: number;
  quantity: number;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: number;
  orderCode: string;
  orderDate: string;
  tableNumber: TableId;
  customerName: string;
  mobileNumber: string;
  orderType: OrderType;
  scheduledDate?: string;
  scheduledTime?: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  customerOrderCount?: number;
  completedAt?: number;
  receiptSentAt?: number;
  reviewedItemIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CustomerProfile {
  id: string;
  mobileNumber: string;
  customerName: string;
  orderCount: number;
  completedCount: number;
  totalSpent: number;
  lastOrderAt: number;
  createdAt: number;
}

export interface ItemReview {
  id: string;
  itemId: string;
  itemName: string;
  orderId: string;
  orderCode: string;
  customerName: string;
  mobileNumber: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface KitchenStaff {
  id: string;
  staffId: string;
  name: string;
  passcode: string;
  phoneNumber?: string;
  role: string;
  isActive: boolean;
  createdAt: number;
}

export interface CustomerSession {
  customerName: string;
  mobileNumber: string;
}
