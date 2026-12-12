"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingCart, X } from "lucide-react";
import { readCart, writeCart, type CartItem } from "@/lib/storefront";

type AddToCartProduct = Pick<CartItem, "name" | "price" | "image" | "available"> & {
  id: string;
};

type AddToCartButtonProps = {
  product: AddToCartProduct;
  isCustomer: boolean;
  variant?: {
    name: string;
    sku: string;
    price: number;
    stock: number;
    image?: string;
  };
  label?: string;
  addedLabel?: string;
  className?: string;
};

export default function AddToCartButton({
  product,
  isCustomer,
  variant,
  label = "Add",
  addedLabel = "Added",
  className = "",
}: AddToCartButtonProps) {
  const [added, setAdded] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);
  const available = variant?.stock ?? product.available;

  function addToCart() {
    if (available < 1) return;
    if (!isCustomer) {
      setLoginPrompt(true);
      return;
    }

    const cart = readCart();
    const name = variant ? `${product.name} - ${variant.name}` : product.name;
    const price = variant?.price ?? product.price;
    const image = variant?.image || product.image;
    const existing = cart.find(
      (item) =>
        item.productId === product.id &&
        item.variantSku === (variant?.sku || undefined),
    );
    const updated: CartItem[] = existing
      ? cart.map((item) => item.productId === product.id
        && item.variantSku === (variant?.sku || undefined)
          ? {
              ...item,
              price,
              available,
              quantity: Math.min(item.quantity + 1, available),
            }
          : item)
      : [...cart, {
          productId: product.id,
          name,
          variantSku: variant?.sku,
          variantName: variant?.name,
          price,
          image,
          available,
          quantity: 1,
        }];

    writeCart(updated);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <>
      <button
        type="button"
        onClick={addToCart}
        disabled={available < 1}
        className={`inline-flex items-center gap-2 rounded-xl bg-[#5b35b5] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#49308e] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      >
        <ShoppingCart size={16} />
        {available < 1 ? "Out of stock" : added ? addedLabel : label}
      </button>

      {loginPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onClick={() => setLoginPrompt(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-to-cart-login-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="add-to-cart-login-title" className="text-xl font-bold text-slate-900">
                  Sign in to add to your cart
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Create a customer account or sign in first, then add products and place your order.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLoginPrompt(false)}
                aria-label="Close sign-in prompt"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700">
                Sign in
              </Link>
              <Link href="/register" className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Create account
              </Link>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
