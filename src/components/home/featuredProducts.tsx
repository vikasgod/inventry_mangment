"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import { money } from "@/lib/storefront";
import AddToCartButton from "@/components/storefront/AddToCartButton";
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

export default function FeaturedProducts() {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isCustomer, setIsCustomer] = useState(false);
  const [swiperInstance, setSwiperInstance] = useState<SwiperInstance | null>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  useEffect(() => {
    fetch("/api/storefront/catalog", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load featured products.");
        setProducts(result.products);
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Unable to load featured products.");
      })
      .finally(() => setLoading(false));

    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        setIsCustomer(result.user?.role === "customer");
      })
      .catch(() => setIsCustomer(false));
  }, []);

  function updateNavigation(swiper: SwiperInstance) {
    setCanScrollBack(!swiper.isBeginning);
    setCanScrollForward(!swiper.isEnd);
  }

  return (
    <section id="featured-products" className="scroll-mt-24 bg-slate-50 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between gap-5">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-600">Picked for you</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Featured products</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Explore some of our latest in-stock finds.</p>
          </div>
          <div className="hidden shrink-0 gap-2 sm:flex">
            <button type="button" onClick={() => swiperInstance?.slidePrev()} disabled={!canScrollBack} aria-label="Scroll products left" className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowLeft size={19} />
            </button>
            <button type="button" onClick={() => swiperInstance?.slideNext()} disabled={!canScrollForward} aria-label="Scroll products right" className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowRight size={19} />
            </button>
          </div>
        </div>

        {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {!loading && !error && products.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h3 className="font-semibold text-slate-800">Products are on their way</h3>
            <p className="mt-2 text-sm text-slate-500">Check back soon to see what’s new in the collection.</p>
          </div>
        )}
        {loading && <div className="flex gap-5 overflow-hidden" aria-label="Loading featured products">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-80 w-64 shrink-0 animate-pulse rounded-2xl bg-slate-200" />)}</div>}
        {!loading && products.length > 0 && (
          <Swiper
            initialSlide={0}
            slidesPerGroup={1}
            modules={[A11y]}
            slidesPerView="auto"
            spaceBetween={20}
            grabCursor
            watchOverflow
            className="!pb-4"
            onSwiper={(swiper) => {
              setSwiperInstance(swiper);
              updateNavigation(swiper);
            }}
            onSlideChange={updateNavigation}
            onResize={updateNavigation}
          >
            {products.map((product) => (
              <SwiperSlide key={product.id} className="!h-auto !w-[min(78vw,280px)]">
                <article className="group relative h-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                  <Link href={`/shop/${product.id}`} aria-label={`View ${product.name} details`} className="block">
                    <div className="relative aspect-[4/3] bg-slate-100">
                      {product.image ? (
                        <Image src={product.image} alt={product.name} fill unoptimized sizes="280px" className="object-cover transition duration-300 group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">Product image</div>
                      )}
                      {product.category && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-700">{product.category}</span>}
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{product.brand || product.sku}</p>
                      <h3 className="mt-1 truncate font-semibold text-slate-900">{product.name}</h3>
                      <p className="mt-1 h-10 overflow-hidden text-sm text-slate-500">{product.description || "A quality pick from our collection."}</p>
                    </div>
                  </Link>
                  <WishlistButton product={product} containerClassName="absolute right-3 top-3 z-10" />
                  <div className="flex items-center justify-between gap-3 p-4 pt-0">
                    <div>
                      <p className="font-bold text-slate-900">{money(product.price)}</p>
                      {product.compareAtPrice > product.price && <p className="text-xs text-slate-400 line-through">{money(product.compareAtPrice)}</p>}
                    </div>
                    {product.variants?.length ? (
                      <Link href={`/shop/${product.id}`} className="rounded-xl bg-[#5b35b5] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#49308e]">
                        Choose options
                      </Link>
                    ) : (
                      <AddToCartButton
                        product={product}
                        isCustomer={isCustomer}
                        className="group-hover:bg-blue-700"
                      />
                    )}
                  </div>
                </article>
              </SwiperSlide>
            ))}
          </Swiper>
        )}
        <div className="mt-6 text-center">
          <Link href="/shop" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
            View all products <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
