"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, ShoppingCart, X } from "lucide-react";
import Image from "next/image";
import { money, readCart, writeCart, type CartItem } from "@/lib/storefront";
import WishlistButton from "@/components/storefront/WishlistButton";

type StoreProduct = {
  id: string;
  name: string;
  description: string;
  sku: string;
  category: string;
  brand: string;
  image: string;
  price: number;
  compareAtPrice: number;
  available: number;
  variants?: { sku: string; name: string; price: number; stock: number }[];
};

export default function ShopPage() {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [addedId, setAddedId] = useState("");
  const [isCustomer, setIsCustomer] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);

  useEffect(() => {
    fetch("/api/storefront/catalog", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load products.");
        setProducts(result.products);
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Unable to load products."))
      .finally(() => setLoading(false));
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        setIsCustomer(result.user?.role === "customer");
      })
      .catch(() => setIsCustomer(false));
  }, []);

  const categories = useMemo(() => ["All", ...new Set(products.map((product) => product.category).filter(Boolean))], [products]);
  const filtered = products.filter((product) =>
    (category === "All" || product.category === category) &&
    `${product.name} ${product.description} ${product.brand}`.toLowerCase().includes(query.toLowerCase())
  );

  function addToCart(product: StoreProduct) {
    if (!isCustomer) {
      setLoginPrompt(true);
      return;
    }
    const cart = readCart();
    const existing = cart.find((item) => item.productId === product.id);
    const updated: CartItem[] = existing
      ? cart.map((item) => item.productId === product.id
          ? { ...item, price: product.price, available: product.available, quantity: Math.min(item.quantity + 1, product.available) }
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
    setAddedId(product.id);
    window.setTimeout(() => setAddedId(""), 1200);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <section className="overflow-hidden rounded-3xl bg-slate-950 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-300">Stock Store</p>
        <div className="mt-3 flex flex-col justify-between gap-7 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Find something you’ll love.</h1>
            <p className="mt-3 text-sm text-slate-300 sm:text-base">Browse our in-stock collection, add your picks to cart, and follow every order from your account.</p>
          </div>
          <div className="flex w-full max-w-sm items-center gap-2 rounded-2xl bg-white px-4 py-3 text-slate-500">
            <Search size={18} />
            <input aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products..." className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" />
          </div>
        </div>
      </section>

      {loginPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onClick={() => setLoginPrompt(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="login-prompt-title" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="login-prompt-title" className="text-xl font-bold text-slate-900">Sign in to add to your cart</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">Create a customer account or sign in first, then add products and place your order.</p>
              </div>
              <button onClick={() => setLoginPrompt(false)} aria-label="Close sign-in prompt" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700">Sign in</Link>
              <Link href="/register" className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50">Create account</Link>
            </div>
          </section>
        </div>
      )}

      <section className="mt-9">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Shop products</h2>
            <p className="mt-1 text-sm text-slate-500">{loading ? "Loading available products…" : `${filtered.length} products available`}</p>
          </div>
          <select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            {categories.map((item) => <option key={item} value={item}>{item === "All" ? "All categories" : item}</option>)}
          </select>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {!loading && !error && filtered.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><h3 className="font-semibold text-slate-800">No products found</h3><p className="mt-2 text-sm text-slate-500">Try another search or check back later.</p></div>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {loading && Array.from({ length: 8 }, (_, index) => <div key={index} className="h-80 animate-pulse rounded-2xl bg-slate-200" />)}
          {filtered.map((product) => (
            <article key={product.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div className="relative aspect-[4/3] bg-slate-100">
                {product.image ? <Link href={`/shop/${product.id}`}><Image src={product.image} alt={product.name} fill unoptimized sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw" className="object-cover transition duration-300 group-hover:scale-105" /></Link> : <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">Product image</div>}
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-700">{product.category}</span>
                <WishlistButton product={product} containerClassName="absolute right-3 top-3 z-10" />
              </div>
              <div className="p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{product.brand || product.sku}</p>
                <h3 className="mt-1 line-clamp-1 text-base font-semibold text-slate-900">{product.name}</h3>
                <p className="mt-1 h-10 overflow-hidden text-sm text-slate-500">{product.description || "A quality pick from our collection."}</p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <div><p className="font-bold text-slate-900">{money(product.price)}</p>{product.compareAtPrice > product.price && <p className="text-xs text-slate-400 line-through">{money(product.compareAtPrice)}</p>}</div>
                  {product.variants?.length ? (
                    <Link href={`/shop/${product.id}`} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">Choose options</Link>
                  ) : (
                    <button onClick={() => addToCart(product)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"><ShoppingCart size={16} />{addedId === product.id ? "Added" : "Add"}</button>
                  )}
                </div>
                <p className="mt-3 text-xs text-emerald-700">{product.available} in stock</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
