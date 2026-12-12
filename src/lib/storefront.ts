export type CartItem = {
  productId: string;
  name: string;
  variantSku?: string;
  variantName?: string;
  price: number;
  image: string;
  available: number;
  quantity: number;
};

const CART_KEY = "stockcrm_customer_cart";

export function readCart(): CartItem[] {
  try {
    const value = localStorage.getItem(CART_KEY);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        item &&
        typeof item.productId === "string" &&
        typeof item.name === "string" &&
        Number.isFinite(item.price) &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("storefront-cart-updated"));
}

export async function getDeliveryEstimate(pincode: string): Promise<number> {
  const response = await fetch(`/api/storefront/delivery-estimate?pincode=${encodeURIComponent(pincode)}`, {
    cache: "no-store",
  });
  const result = await response.json() as { days?: number; message?: string };
  if (!response.ok) throw new Error(result.message || "Unable to check delivery for this pincode.");
  if (typeof result.days !== "number" || !Number.isInteger(result.days)) {
    throw new Error("The delivery estimate response was invalid.");
  }
  return result.days;
}

export function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}
