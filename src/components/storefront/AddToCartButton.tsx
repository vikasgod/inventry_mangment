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
  label?: string;
  addedLabel?: string;
  className?: string;
};

export default function AddToCartButton({
  product,
  isCustomer,
  label = "Add",
  addedLabel = "Added",
  className = "",
}: AddToCartButtonProps) {
  const [added, setAdded] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);

  function addToCart() {
    if (!isCustomer) {
      setLoginPrompt(true);
      return;
    }

    const cart = readCart();
    const existing = cart.find((item) => item.productId === product.id);
    const updated: CartItem[] = existing
      ? cart.map((item) => item.productId === product.id
          ? {
              ...item,
              price: product.price,
              available: product.available,
              quantity: Math.min(item.quantity + 1, product.available),
            }
          : item)
      : [...cart, {
          productId: product.id,
          name: product.name,
          price: product.price,
          image: product.image,
          available: product.available,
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
        className={`inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 ${className}`}
      >
        <ShoppingCart size={16} />
        {added ? addedLabel : label}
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
