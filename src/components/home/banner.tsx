"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowRight, BadgeCheck, PackageCheck, Truck } from "lucide-react";
import { money } from "@/lib/storefront";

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
};

export default function Banner() {
  const [product, setProduct] = useState<StoreProduct | null>(null);

  useEffect(() => {
    fetch("/api/storefront/catalog", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load products.");
        setProduct(Array.isArray(result.products) && result.products.length > 0 ? result.products[0] : null);
      })
      .catch(() => setProduct(null));
  }, []);

  return (
    <section className="relative isolate overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_35%,rgba(37,99,235,0.36),transparent_42%),linear-gradient(115deg,#020617_20%,#0f172a_70%,#172554)]" />
      <div className="mx-auto grid min-h-[560px] max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-400/10 px-4 py-2 text-sm font-medium text-blue-200">
            <BadgeCheck size={16} />
            {product ? "Featured in-stock product" : "A better way to shop"}
          </div>
          <h1 className="mt-7 text-4xl font-black leading-[1.08] tracking-tight sm:text-6xl">
            {product ? product.name : "Good finds."}
            <span className="block text-blue-400">{product ? "Ready when you are." : "Ready when you are."}</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
            {product?.description ||
              "Discover quality picks from our collection, shop what’s in stock, and get your order moving in just a few clicks."}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/shop" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500">
              Explore the shop <ArrowRight size={18} />
            </Link>
            <a href="#featured-products" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10">
              Browse featured <ArrowDown size={17} />
            </a>
          </div>
          <div className="mt-12 flex flex-wrap gap-x-7 gap-y-3 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2"><PackageCheck size={17} className="text-blue-300" /> In-stock picks</span>
            <span className="inline-flex items-center gap-2"><Truck size={17} className="text-blue-300" /> Order updates</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-lg">
          <div className="absolute -inset-8 rounded-full bg-blue-500/15 blur-3xl" />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-black/30 backdrop-blur sm:p-7">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-300">{product?.category || "Your next great find"}</span>
              <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                {product ? `${product.available} in stock` : "In stock"}
              </span>
            </div>
            <div className="my-7 flex aspect-[1.35/1] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/20 via-slate-800 to-indigo-500/20">
              {product?.image ? (
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 90vw, 520px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-36 w-36 items-center justify-center rounded-[2rem] border border-white/15 bg-white/10 shadow-2xl shadow-blue-950/40 sm:h-44 sm:w-44">
                  <PackageCheck size={76} strokeWidth={1.2} className="text-blue-200 sm:h-24 sm:w-24" />
                </div>
              )}
            </div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-blue-300">{product?.brand || product?.sku || "Curated collection"}</p>
                <p className="mt-1 text-xl font-bold text-white sm:text-2xl">{product ? money(product.price) : "Made for everyday"}</p>
              </div>
              <Link
                href={product ? `/shop/${product.id}` : "/shop"}
                aria-label={product ? `View ${product.name} details` : "Shop the collection"}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 transition hover:bg-blue-100"
              >
                <ArrowRight size={20} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
