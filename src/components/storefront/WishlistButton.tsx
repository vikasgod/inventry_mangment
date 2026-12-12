"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { useWishlist, type WishlistProduct } from "@/components/storefront/WishlistProvider";

export default function WishlistButton({
  product,
  className = "",
  containerClassName = "",
}: {
  product: WishlistProduct;
  className?: string;
  containerClassName?: string;
}) {
  const { products, pendingIds, toggleWishlist } = useWishlist();
  const [error, setError] = useState("");
  const isSaved = products.some((item) => item.id === product.id);
  const isPending = pendingIds.includes(product.id);

  async function handleToggle() {
    setError("");
    try {
      await toggleWishlist(product);
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Unable to update your wishlist.");
    }
  }

  return (
    <span className={`inline-flex ${containerClassName}`}>
      <span className="relative inline-flex">
        <button
          type="button"
          onClick={handleToggle}
          disabled={isPending}
          aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isSaved}
          title={isSaved ? "Remove from wishlist" : "Add to wishlist"}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition hover:border-violet-300 hover:text-violet-700 disabled:cursor-wait disabled:opacity-60 ${className}`}
        >
          <Heart
            size={18}
            className={isSaved ? "fill-violet-600 text-violet-600" : ""}
          />
        </button>
        {error && (
          <span
            role="alert"
            className="absolute right-0 top-full z-30 mt-1 w-56 rounded-lg bg-rose-50 p-2 text-xs text-rose-700 shadow"
          >
            {error}
          </span>
        )}
      </span>
    </span>
  );
}
