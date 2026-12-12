"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronDown, PackageCheck } from "lucide-react";
import { A11y, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import AddToCartButton from "@/components/storefront/AddToCartButton";
import ProductReviews from "@/components/storefront/ProductReviews";
import WishlistButton from "@/components/storefront/WishlistButton";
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
  specifications?: {
    modelName?: string;
    numberOfComp?: number;
    waterResistance?: string;
    material?: string;
    numberOfPockets?: number;
    width?: string;
    height?: string;
    closure?: string;
    color?: string;
  };
  variants?: Array<{
    id: string;
    name: string;
    sku: string;
    price: number;
    stock: number;
    color?: string;
    image?: string;
  }>;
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
  const [selectedVariantSku, setSelectedVariantSku] = useState("");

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

    fetch("/api/storefront/catalog?includeUnavailable=true", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { products?: StoreProduct[]; message?: string };
        if (!response.ok) throw new Error(result.message || "Unable to load this product.");
        const foundProduct = result.products?.find((item) => item.id === productId);
        if (active) {
          setProduct(foundProduct || null);
          setSelectedVariantSku(
            foundProduct?.variants?.find((variant) => variant.stock > 0)?.sku ||
              foundProduct?.variants?.[0]?.sku ||
              "",
          );
        }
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
        <Link href="/shop" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#5b35b5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#49308e]">
          <ArrowLeft size={16} /> Back to shop
        </Link>
      </div>
    );
  }

  const selectedVariant =
    product.variants?.find((variant) => variant.sku === selectedVariantSku) ||
    product.variants?.[0];
  const displayPrice = selectedVariant?.price ?? product.price;
  const displayCompareAtPrice = product.compareAtPrice;
  const displayAvailable = selectedVariant?.stock ?? product.available;
  const displayImage = selectedVariant?.image || product.image;
  const galleryImages = selectedVariant?.image ? [selectedVariant.image] : product.images;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <Link href="/shop" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#5b35b5]">
        <ArrowLeft size={16} /> Back to shop
      </Link>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-slate-100">
          {galleryImages.length > 1 ? (
            <Swiper
              modules={[A11y, Pagination]}
              pagination={{ clickable: true }}
              loop
              className="h-full w-full"
              onSwiper={setGallerySwiper}
            >
              {galleryImages.map((image, index) => (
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
          ) : displayImage ? (
            <Image src={displayImage} alt={selectedVariant ? `${product.name} - ${selectedVariant.name}` : product.name} fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm font-medium text-slate-400">Product image</div>
          )}
          {galleryImages.length > 1 && (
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
          <WishlistButton product={product} containerClassName="absolute right-4 top-4 z-10" />
        </div>

        <section className="flex flex-col justify-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-600">
            {product.brand || product.category || "Stock Store"}
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">{product.name}</h1>
          <p className="mt-3 text-sm text-slate-500">SKU: {product.sku}</p>
          <div className="mt-8 flex items-baseline gap-3">
            <p className="text-2xl font-bold text-slate-900">{money(displayPrice)}</p>
            {displayCompareAtPrice > displayPrice && (
              <p className="text-base text-slate-400 line-through">{money(displayCompareAtPrice)}</p>
            )}
          </div>

          <p className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-emerald-700">
            <PackageCheck size={18} />
            {displayAvailable} in stock
          </p>

          {product.variants && product.variants.length > 0 && (
            <section className="mt-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Available variants</h2>
                {selectedVariant && (
                  <span className="text-xs text-slate-500">Selected: {selectedVariant.color || selectedVariant.name}</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {product.variants.map((variant) => {
                  const active = variant.sku === selectedVariant?.sku;
                  return (
                    <button
                      type="button"
                      key={variant.sku}
                      onClick={() => setSelectedVariantSku(variant.sku)}
                      disabled={variant.stock <= 0}
                      className={`flex items-center gap-3 rounded-xl border p-2 text-left transition ${
                        active
                          ? "border-[#6d43bf] bg-violet-50 ring-2 ring-violet-100"
                          : "border-slate-200 bg-white hover:border-violet-300"
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        {variant.image ? (
                          <Image src={variant.image} alt={variant.name} fill unoptimized sizes="56px" className="object-cover" />
                        ) : (
                          <PackageCheck size={18} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-slate-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-800">{variant.color || variant.name}</p>
                        <p className="mt-1 text-xs font-semibold text-[#5b35b5]">{money(variant.price)}</p>
                        <p className="mt-1 text-[10px] text-slate-400">{variant.stock > 0 ? `${variant.stock} in stock` : "Out of stock"}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <details open className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-bold text-slate-900 marker:hidden">
              All details
              <ChevronDown size={18} className="text-slate-400" />
            </summary>
            <div className="border-t border-slate-100 px-5">
              <details open className="border-b border-slate-100">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-semibold text-slate-800 marker:hidden">
                  Highlights
                  <ChevronDown size={16} className="text-slate-400" />
                </summary>
                <dl className="mb-4 grid gap-x-6 gap-y-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  {[
                    ["Number of Compartments", product.specifications?.numberOfComp],
                    ["Material", product.specifications?.material],
                    ["Number of Pockets", product.specifications?.numberOfPockets],
                    ["Color", product.specifications?.color],
                  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "").map(([label, value]) => (
                    <div key={String(label)} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-semibold text-slate-800">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              <details className="border-b border-slate-100">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-semibold text-slate-800 marker:hidden">
                  Specification
                  <ChevronDown size={16} className="text-slate-400" />
                </summary>
                <dl className="mb-4 grid gap-x-6 gap-y-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  {[
                    ["Model Name", product.specifications?.modelName],
                    ["Category", product.category],
                    ["Number of Compartments", product.specifications?.numberOfComp],
                    ["Water Resistance", product.specifications?.waterResistance],
                    ["Material", product.specifications?.material],
                    ["Number of Pockets", product.specifications?.numberOfPockets],
                    ["Width", product.specifications?.width],
                    ["Height", product.specifications?.height],
                    ["Closure", product.specifications?.closure],
                    ["Color", product.specifications?.color],
                    ["SKU", product.sku],
                  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "").map(([label, value]) => (
                    <div key={String(label)} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-semibold text-slate-800">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </details>

              <details className="border-b border-slate-100">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-semibold text-slate-800 marker:hidden">
                  Description
                  <ChevronDown size={16} className="text-slate-400" />
                </summary>
                <p className="mb-4 whitespace-pre-line text-sm leading-6 text-slate-600">
                  {product.description || "A quality pick from our collection."}
                </p>
              </details>

              <details className="border-b border-slate-100">
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-semibold text-slate-800 marker:hidden">
                  Manufacture info
                  <ChevronDown size={16} className="text-slate-400" />
                </summary>
                <dl className="mb-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm">
                  <div className="grid grid-cols-[120px_1fr] gap-3">
                    <dt className="text-slate-500">Brand</dt>
                    <dd className="font-semibold text-slate-800">{product.brand || "Not specified"}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] gap-3">
                    <dt className="text-slate-500">Product SKU</dt>
                    <dd className="font-semibold text-slate-800">{product.sku}</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] gap-3">
                    <dt className="text-slate-500">Country of Origin</dt>
                    <dd className="font-semibold text-slate-800">India</dd>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] gap-3">
                    <dt className="text-slate-500">Name of address and manufacturer</dt>                                                   
                    <dd className="font-semibold text-slate-800">{product.brand}</dd>
                  </div>
                </dl>
              </details>
            </div>
          </details>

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
            variant={selectedVariant}
            label="Add to cart"
            addedLabel="Added to cart"
            className="mt-7 w-full justify-center px-6 py-3.5 text-base sm:w-fit"
          />
        </section>
      </div>
      <ProductReviews productId={product.id} isCustomer={isCustomer} />
    </div>
  );
}
