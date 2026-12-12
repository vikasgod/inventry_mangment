"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import { getDeliveryEstimate, money, readCart, writeCart, type CartItem } from "@/lib/storefront";

type CheckoutResponse = {
  order: { id: string; orderNumber: string };
  payment?: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    customer: { name: string; email: string; phone: string };
  };
};

type RazorpayResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (result: RazorpayResult) => void | Promise<void>;
  modal: { ondismiss: () => void };
};

function isSameCartLine(left: CartItem, right: CartItem) {
  return left.productId === right.productId &&
    (left.variantSku || "") === (right.variantSku || "");
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

async function loadRazorpay() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load the payment window. Check your connection and retry."));
    document.body.appendChild(script);
  });
  if (!window.Razorpay) throw new Error("Online payment is unavailable right now.");
}

export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "Razorpay">("COD");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryDays, setDeliveryDays] = useState<number | null>(null);
  const [checkingDelivery, setCheckingDelivery] = useState(true);
  const [deliveryError, setDeliveryError] = useState("");

  useEffect(() => {
    let active = true;
    const items = readCart();
    setCart(items);
    if (!items.length) {
      setCheckingDelivery(false);
      return () => { active = false; };
    }

    async function loadDeliveryEstimate() {
      try {
        const profileResponse = await fetch("/api/storefront/profile", { cache: "no-store" });
        const profileResult = await profileResponse.json();
        if (!profileResponse.ok) throw new Error(profileResult.message || "Unable to load your delivery address.");
        const pincode = String(profileResult.profile?.pincode || "").trim();
        if (!/^\d{6}$/.test(pincode)) {
          throw new Error("Add a valid delivery pincode to your profile before placing an order.");
        }
        if (active) setDeliveryPincode(pincode);
        const days = await getDeliveryEstimate(pincode);
        if (active) setDeliveryDays(days);
      } catch (deliveryLoadError) {
        if (active) setDeliveryError(deliveryLoadError instanceof Error ? deliveryLoadError.message : "Unable to check delivery for your address.");
      } finally {
        if (active) setCheckingDelivery(false);
      }
    }

    void loadDeliveryEstimate();
    return () => { active = false; };
  }, []);

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);

  function updateCart(next: CartItem[]) {
    setCart(next);
    writeCart(next);
  }

  async function placeOrder() {
    if (!cart.length || paying) return;
    setError("");
    if (deliveryDays === null || deliveryError) {
      setError(deliveryError || "Delivery is not available for your saved pincode. Please update your delivery address or pincode.");
      return;
    }
    setPaying(true);
    let createdOrderId = "";
    let onlineCheckoutStarted = false;
    let cleanupWarning = "";
    try {
      const response = await fetch("/api/storefront/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod,
          items: cart.map(({ productId, variantSku, quantity }) => ({ productId, variantSku, quantity })),
        }),
      });
      const result = await response.json() as CheckoutResponse & { message?: string };
      if (!response.ok) throw new Error(result.message || "Unable to place your order.");
      createdOrderId = result.order.id;

      if (!result.payment) {
        writeCart([]);
        router.push("/profile?order=placed");
        return;
      }

      await loadRazorpay();
      onlineCheckoutStarted = true;
      const Razorpay = window.Razorpay!;
      const checkout = new Razorpay({
        key: result.payment.keyId,
        amount: result.payment.amount,
        currency: result.payment.currency,
        name: "Stock Store",
        description: `Order ${result.order.orderNumber}`,
        order_id: result.payment.orderId,
        prefill: {
          name: result.payment.customer.name,
          email: result.payment.customer.email,
          contact: result.payment.customer.phone,
        },
        theme: { color: "#2563eb" },
        handler: async (payment) => {
          try {
            const verification = await fetch("/api/storefront/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: result.order.id, ...payment }),
            });
            const verified = await verification.json();
            if (!verification.ok) throw new Error(verified.message || "Payment could not be verified.");
            writeCart([]);
            router.push("/profile?order=placed");
          } catch (verificationError) {
            setError(verificationError instanceof Error ? verificationError.message : "Payment could not be verified. Check your orders before retrying.");
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => void (async () => {
            try {
              const cancelResponse = await fetch(`/api/storefront/orders/${result.order.id}/cancel`, { method: "POST" });
              if (!cancelResponse.ok) {
                const cancelResult = await cancelResponse.json();
                throw new Error(cancelResult.message || "Unable to release this payment reservation.");
              }
            } catch (cancelError) {
              setError(cancelError instanceof Error ? cancelError.message : "Unable to release this payment reservation.");
            } finally {
              setPaying(false);
            }
          })(),
        },
      });
      onlineCheckoutStarted = true;
      checkout.open();
    } catch (checkoutError) {
      if (createdOrderId && !onlineCheckoutStarted) {
        try {
          const cancelResponse = await fetch(`/api/storefront/orders/${createdOrderId}/cancel`, { method: "POST" });
          if (!cancelResponse.ok) {
            const cancelResult = await cancelResponse.json();
            cleanupWarning = ` ${cancelResult.message || "The reserved stock may need store assistance."}`;
          }
        } catch {
          cleanupWarning = " The reserved stock could not be released; contact the store before retrying.";
        }
      }
      setError(`${checkoutError instanceof Error ? checkoutError.message : "Unable to place your order."}${cleanupWarning}`);
      setPaying(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Your selection</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Shopping cart</h1>
      </div>
      {cart.length > 0 && (
        <div className={`mb-6 rounded-2xl border p-4 text-sm ${deliveryError ? "border-red-200 bg-red-50 text-red-800" : "border-blue-100 bg-blue-50 text-blue-800"}`}>
          {checkingDelivery ? (
            <p role="status">Checking delivery to your saved pincode…</p>
          ) : deliveryDays !== null ? (
            <p role="status">Estimated delivery to {deliveryPincode}: {deliveryDays} {deliveryDays === 1 ? "day" : "days"}.</p>
          ) : (
            <div>
              <p role="alert">{deliveryError || "Items cannot be delivered to your pincode. Please change your address or pincode."}</p>
              <Link href="/profile" className="mt-2 inline-block font-semibold underline underline-offset-2">Change address or pincode</Link>
            </div>
          )}
        </div>
      )}
      {!cart.length ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center">
          <ShoppingBag className="mx-auto text-slate-300" size={40} />
          <h2 className="mt-4 text-xl font-bold text-slate-900">Your cart is empty</h2>
          <p className="mt-2 text-sm text-slate-500">Discover products and add your favourites here.</p>
          <Link href="/shop" className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">Browse products</Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <section className="space-y-3">
            {cart.map((item) => (
              <article key={`${item.productId}:${item.variantSku || "base"}`} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                  {item.image ? <Image src={item.image} alt="" fill unoptimized sizes="96px" className="object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-slate-400">Product</div>}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-slate-900">{item.name}</h2>
                  <p className="mt-1 text-sm font-semibold text-blue-700">{money(item.price)}</p>
                  <p className={`mt-2 text-xs font-medium ${deliveryDays !== null ? "text-emerald-700" : "text-red-600"}`}>
                    {checkingDelivery
                      ? "Checking delivery estimate…"
                      : deliveryDays !== null
                        ? `Estimated delivery in ${deliveryDays} ${deliveryDays === 1 ? "day" : "days"}`
                        : "Delivery unavailable to saved pincode"}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-lg border border-slate-200">
                      <button aria-label={`Decrease ${item.name} quantity`} disabled={item.quantity <= 1} onClick={() => updateCart(cart.map((line) => isSameCartLine(line, item) ? { ...line, quantity: line.quantity - 1 } : line))} className="p-2 text-slate-600 disabled:opacity-40"><Minus size={15} /></button>
                      <span className="min-w-8 text-center text-sm font-semibold">{item.quantity}</span>
                      <button aria-label={`Increase ${item.name} quantity`} disabled={item.quantity >= (item.available || 99)} onClick={() => updateCart(cart.map((line) => isSameCartLine(line, item) ? { ...line, quantity: line.quantity + 1 } : line))} className="p-2 text-slate-600 disabled:opacity-40"><Plus size={15} /></button>
                    </div>
                    <button onClick={() => updateCart(cart.filter((line) => !isSameCartLine(line, item)))} className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"><Trash2 size={14} />Remove</button>
                  </div>
                </div>
              </article>
            ))}
            <Link href="/shop" className="inline-block pt-2 text-sm font-semibold text-blue-700 hover:text-blue-800">← Continue shopping</Link>
          </section>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-900">Order summary</h2>
            <div className="mt-5 flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="mt-3 flex justify-between text-sm text-slate-600"><span>Delivery</span><span className="font-medium text-emerald-700">Free</span></div>
            <div className="my-5 border-t border-slate-100" />
            <div className="flex justify-between font-bold text-slate-900"><span>Total</span><span>{money(subtotal)}</span></div>
            <fieldset className="mt-6 space-y-3">
              <legend className="mb-3 text-sm font-semibold text-slate-800">Payment method</legend>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
                <input type="radio" name="payment" checked={paymentMethod === "COD"} onChange={() => setPaymentMethod("COD")} className="mt-1 accent-blue-600" />
                <span><span className="block text-sm font-semibold text-slate-800">Cash on Delivery</span><span className="text-xs text-slate-500">Pay when your order arrives</span></span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
                <input type="radio" name="payment" checked={paymentMethod === "Razorpay"} onChange={() => setPaymentMethod("Razorpay")} className="mt-1 accent-blue-600" />
                <span><span className="block text-sm font-semibold text-slate-800">Pay online with Razorpay</span><span className="text-xs text-slate-500">UPI, cards, net banking & more</span></span>
              </label>
            </fieldset>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={paying || checkingDelivery || deliveryDays === null || !!deliveryError} onClick={() => void placeOrder()} className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
              {paying ? "Processing…" : deliveryDays === null ? "Delivery unavailable" : paymentMethod === "COD" ? "Place order" : "Pay and place order"}
            </button>
            <p className="mt-3 text-center text-xs leading-5 text-slate-400">Your stock is reserved when the order is placed. Online payments are verified securely.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
