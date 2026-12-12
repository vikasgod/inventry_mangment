"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type WishlistProduct = {
  id: string;
  name: string;
  description?: string;
  sku?: string;
  category?: string;
  brand?: string;
  image?: string;
  price?: number;
  compareAtPrice?: number;
  available?: number;
};

type WishlistContextValue = {
  products: WishlistProduct[];
  loading: boolean;
  error: string;
  isCustomer: boolean;
  pendingIds: string[];
  toggleWishlist: (product: WishlistProduct) => Promise<void>;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({
  isCustomer,
  children,
}: {
  isCustomer: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<WishlistProduct[]>([]);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(isCustomer);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!isCustomer) {
      setProducts([]);
      setLoading(false);
      setError("");
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError("");
    fetch("/api/storefront/wishlist", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { products?: WishlistProduct[]; message?: string };
        if (!response.ok) throw new Error(result.message || "Unable to load your wishlist.");
        if (active) setProducts(result.products || []);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load your wishlist.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isCustomer]);

  async function toggleWishlist(product: WishlistProduct) {
    if (!isCustomer) {
      router.push("/login");
      return;
    }
    if (pendingIds.includes(product.id)) return;

    const removing = products.some((item) => item.id === product.id);
    setPendingIds((current) => [...current, product.id]);
    setError("");
    try {
      const response = await fetch("/api/storefront/wishlist", {
        method: removing ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const result = await response.json() as { message?: string };
      if (response.status === 401) {
        router.push("/login");
        throw new Error("Please sign in again to update your wishlist.");
      }
      if (!response.ok) throw new Error(result.message || "Unable to update your wishlist.");

      setProducts((current) =>
        removing
          ? current.filter((item) => item.id !== product.id)
          : [product, ...current.filter((item) => item.id !== product.id)],
      );
    } catch (toggleError) {
      const message = toggleError instanceof Error ? toggleError.message : "Unable to update your wishlist.";
      setError(message);
      throw toggleError;
    } finally {
      setPendingIds((current) => current.filter((id) => id !== product.id));
    }
  }

  return (
    <WishlistContext.Provider
      value={{ products, loading, error, isCustomer, pendingIds, toggleWishlist }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used within WishlistProvider.");
  return context;
}
