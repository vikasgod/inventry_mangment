"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, PackageCheck } from "lucide-react";
import { A11y, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import AddToCartButton from "@/components/storefront/AddToCartButton";
import { getDeliveryEstimate, money } from "@/lib/storefront";

type StoreProduct = {
  id: string;
  name: string;
  description: string;
  sku: string;
  category: string;
  brand: string;
  image: string;
  images: string[];
  price: number;
  compareAtPrice: number;
  available: number;
};

export default function ProductDetail({ productId }: { productId: string }) {
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [isCustomer, setIsCustomer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gallerySwiper, setGallerySwiper] = useState<SwiperInstance | null>(null);
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryDays, setDeliveryDays] = useState<number | null>(null);
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  const [loadingDeliveryAddress, setLoadingDeliveryAddress] = useState(true);
  const [deliveryError, setDeliveryError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setProduct(null);
    setIsCustomer(false);
    setDeliveryPincode("");
    setDeliveryDays(null);
    setCheckingDelivery(false);
    setLoadingDeliveryAddress(true);
    setDeliveryError("");

    fetch("/api/storefront/catalog", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { products?: StoreProduct[]; message?: string };
        if (!response.ok) throw new Error(result.message || "Unable to load this product.");
        const foundProduct = result.products?.find((item) => item.id === productId);
        if (active) setProduct(foundProduct || null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load this product.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          if (active) setLoadingDeliveryAddress(false);
          return;
        }
        const result = await response.json();
        if (!active) return;
        if (result.user?.role !== "customer") {
          setLoadingDeliveryAddress(false);
          return;
        }
        setIsCustomer(true);

        try {
          const profileResponse = await fetch("/api/storefront/profile", { cache: "no-store" });
          const profileResult = await profileResponse.json();
          if (!profileResponse.ok) {
            throw new Error(profileResult.message || "Unable to load your saved delivery pincode.");
          }

          const savedPincode = String(profileResult.profile?.pincode || "").trim();
          if (!active) return;
          if (!savedPincode) {
            setDeliveryError("Add a delivery pincode to your profile to check delivery.");
            return;
          }
          setDeliveryPincode(savedPincode);
          setCheckingDelivery(true);
          try {
            const days = await getDeliveryEstimate(savedPincode);
            if (active) setDeliveryDays(days);
          } catch (lookupError) {
            if (active) setDeliveryError(lookupError instanceof Error ? lookupError.message : "Unable to check delivery.");
          } finally {
            if (active) setCheckingDelivery(false);
          }
        } catch (profileError) {
          if (active) setDeliveryError(profileError instanceof Error ? profileError.message : "Unable to load your saved delivery pincode.");
        } finally {
          if (active) setLoadingDeliveryAddress(false);
        }
      })
      .catch(() => {
        if (active) {
          setIsCustomer(false);
          setLoadingDeliveryAddress(false);
        }
      });

    return () => {
      active = false;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-16">
        <div className="aspect-square animate-pulse rounded-3xl bg-slate-200" />
        <div className="space-y-5 py-4">
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-slate-200" />
          <div className="h-24 animate-pulse rounded bg-slate-200" />
          <div className="h-12 w-40 animate-pulse rounded bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {error ? "Unable to load product" : "Product not found"}
        </h1>
        <p role={error ? "alert" : undefined} className="mt-2 text-sm text-slate-600">
          {error || "This product may no longer be available."}
        </p>
        <Link href="/shop" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
          <ArrowLeft size={16} /> Back to shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <Link href="/shop" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700">
        <ArrowLeft size={16} /> Back to shop
      </Link>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-slate-100">
          {product.images.length > 1 ? (
            <Swiper
              modules={[A11y, Pagination]}
              pagination={{ clickable: true }}
              loop
              className="h-full w-full"
              onSwiper={setGallerySwiper}
            >
              {product.images.map((image, index) => (
                <SwiperSlide key={`${image}-${index}`} className="relative h-full">
                  <Image
                    src={image}
                    alt={`${product.name} - image ${index + 1}`}
                    fill
                    unoptimized
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </SwiperSlide>
              ))}
            </Swiper>
          ) : product.image ? (
            <Image src={product.image} alt={product.name} fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">Product image</div>
          )}
          {product.images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => gallerySwiper?.slidePrev()}
                aria-label="Previous product image"
                className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md transition hover:bg-white sm:left-4"
              >
                <ArrowLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => gallerySwiper?.slideNext()}
                aria-label="Next product image"
                className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md transition hover:bg-white sm:right-4"
              >
                <ArrowRight size={20} />
              </button>
            </>
          )}
          {product.category && (
            <span className="absolute left-4 top-4 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-slate-700">
              {product.category}
            </span>
          )}
        </div>

        <section className="flex flex-col justify-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-600">
            {product.brand || product.category || "Stock Store"}
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">{product.name}</h1>
          <p className="mt-3 text-sm text-slate-500">SKU: {product.sku}</p>
          <p className="mt-6 whitespace-pre-line text-base leading-7 text-slate-600">
            {product.description || "A quality pick from our collection."}
          </p>

          <div className="mt-8 flex items-baseline gap-3">
            <p className="text-2xl font-bold text-slate-900">{money(product.price)}</p>
            {product.compareAtPrice > product.price && (
              <p className="text-base text-slate-400 line-through">{money(product.compareAtPrice)}</p>
            )}
          </div>

          <p className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-emerald-700">
            <PackageCheck size={18} />
            {product.available} in stock
          </p>

          <section className="mt-7 max-w-md rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-800">Delivery estimate</h2>
            {loadingDeliveryAddress || checkingDelivery ? (
              <p role="status" className="mt-3 text-sm text-slate-500">Checking delivery to your saved pincode…</p>
            ) : deliveryDays !== null ? (
              <p role="status" className="mt-3 text-sm font-medium text-emerald-700">
                Estimated delivery in {deliveryDays} {deliveryDays === 1 ? "day" : "days"} to {deliveryPincode}.
              </p>
            ) : deliveryError ? (
              <div className="mt-3">
                <p role="alert" className="text-sm text-red-600">{deliveryError}</p>
                {isCustomer && <Link href="/profile" className="mt-2 inline-block text-sm font-semibold text-blue-700 hover:text-blue-800">Change delivery address or pincode</Link>}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                <Link href="/login" className="font-semibold text-blue-700 hover:text-blue-800">Sign in</Link> to see delivery time for your saved address.
              </p>
            )}
          </section>

          <AddToCartButton
            product={product}
            isCustomer={isCustomer}
            label="Add to cart"
            addedLabel="Added to cart"
            className="mt-7 w-full justify-center px-6 py-3.5 text-base sm:w-fit"
          />
        </section>
      </div>
    </div>
  );
}
