"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImagePlus, Star, X } from "lucide-react";

type Review = {
  id: string;
  customerName: string;
  customerUsername: string;
  rating: number;
  description: string;
  images: { url: string; publicId: string }[];
  verifiedPurchase: boolean;
  createdAt: string;
};

type EligibleOrder = {
  id: string;
  orderNumber: string;
  placedAt: string;
};

type ReviewsResponse = {
  reviews?: Review[];
  totalReviews?: number;
  averageRating?: number;
  eligibleOrders?: EligibleOrder[];
  hasDeliveredOrder?: boolean;
  message?: string;
};

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ProductReviews({
  productId,
  isCustomer,
}: {
  productId: string;
  isCustomer: boolean;
}) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [totalReviews, setTotalReviews] = useState(0);
  const [averageRating, setAverageRating] = useState(0);
  const [eligibleOrders, setEligibleOrders] = useState<EligibleOrder[]>([]);
  const [hasDeliveredOrder, setHasDeliveredOrder] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [reviewLoading, setReviewLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [rating, setRating] = useState(5);
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const loadReviews = useCallback(async () => {
    setReviewLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/storefront/reviews?productId=${encodeURIComponent(productId)}`,
        { cache: "no-store" },
      );
      const result = await response.json() as ReviewsResponse;
      if (!response.ok) throw new Error(result.message || "Unable to load reviews.");
      setReviews(result.reviews || []);
      setTotalReviews(result.totalReviews || 0);
      setAverageRating(result.averageRating || 0);
      setEligibleOrders(result.eligibleOrders || []);
      setHasDeliveredOrder(Boolean(result.hasDeliveredOrder));
      setSelectedOrderId(result.eligibleOrders?.[0]?.id || "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load reviews.");
    } finally {
      setReviewLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    const objectUrls = images.map((file) => URL.createObjectURL(file));
    setPreviews(objectUrls);
    return () => objectUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [images]);

  function chooseImages(files: FileList | null) {
    if (!files) return;
    const selected = Array.from(files);
    if (selected.length > MAX_IMAGES) {
      setError(`You can upload up to ${MAX_IMAGES} review images.`);
      return;
    }
    if (selected.some((file) => !ALLOWED_IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_IMAGE_SIZE)) {
      setError("Review images must be JPG, PNG or WebP and 5 MB or less each.");
      return;
    }
    setError("");
    setImages(selected);
  }

  function removeImage(index: number) {
    setImages((current) => current.filter((_, fileIndex) => fileIndex !== index));
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("productId", productId);
      formData.append("orderId", selectedOrderId);
      formData.append("rating", String(rating));
      formData.append("description", description);
      images.forEach((file) => formData.append("images", file));

      const response = await fetch("/api/storefront/reviews", {
        method: "POST",
        body: formData,
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || "Unable to submit your review.");

      setSuccess("Thanks for sharing your review.");
      setRating(5);
      setDescription("");
      setImages([]);
      await loadReviews();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to submit your review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="reviews" className="mt-12 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">Customer feedback</p>
          <h2 className="mt-1 text-2xl font-black text-slate-900">Product reviews</h2>
        </div>
        <div className="flex items-center gap-2" aria-label={`${averageRating.toFixed(1)} out of 5 stars`}>
          <Star size={20} className="fill-amber-400 text-amber-400" />
          <span className="font-bold text-slate-900">{averageRating ? averageRating.toFixed(1) : "—"}</span>
          <span className="text-sm text-slate-500">({totalReviews} {totalReviews === 1 ? "review" : "reviews"})</span>
        </div>
      </div>

      {reviewLoading ? (
        <div className="mt-5 h-40 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <>
          {error && (
            <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
              {success}
            </p>
          )}

          {isCustomer && eligibleOrders.length > 0 ? (
            <form
              onSubmit={submitReview}
              className="mt-6 rounded-2xl border border-violet-100 bg-white p-5 shadow-sm sm:p-6"
            >
              <h3 className="text-lg font-bold text-slate-900">Review your delivered purchase</h3>
              <p className="mt-1 text-sm text-slate-500">
                Reviews are available only for products in your delivered orders.
              </p>
              <label className="mt-5 block text-sm font-semibold text-slate-700">
                Delivered order
                <select
                  required
                  value={selectedOrderId}
                  onChange={(event) => setSelectedOrderId(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-violet-500 sm:max-w-md"
                >
                  {eligibleOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.orderNumber} · {new Date(order.placedAt).toLocaleDateString("en-IN")}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset className="mt-5">
                <legend className="text-sm font-semibold text-slate-700">Your rating</legend>
                <div className="mt-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      key={value}
                      onClick={() => setRating(value)}
                      aria-label={`${value} star${value === 1 ? "" : "s"}`}
                      aria-pressed={rating === value}
                      className="rounded-md p-1 transition hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    >
                      <Star
                        size={25}
                        className={value <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm text-slate-500">{rating} out of 5</span>
                </div>
              </fieldset>

              <label className="mt-5 block text-sm font-semibold text-slate-700">
                Your review
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={5}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Share what you liked or how the product worked for you."
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-violet-500"
                />
                <span className="mt-1 block text-xs font-normal text-slate-400">
                  {description.length}/2,000 characters (minimum 10)
                </span>
              </label>

              <div className="mt-5">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-violet-300 hover:text-violet-700">
                  <ImagePlus size={17} /> Add photos (optional)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      chooseImages(event.currentTarget.files);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>
                <p className="mt-2 text-xs text-slate-400">Up to 5 JPG, PNG or WebP images, 5 MB each.</p>
                {previews.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {previews.map((url, index) => (
                      <div key={url} className="relative h-20 w-20 overflow-hidden rounded-xl border border-slate-200">
                        <Image
                          src={url}
                          alt={`Review upload ${index + 1}`}
                          width={80}
                          height={80}
                          unoptimized
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          aria-label={`Remove review image ${index + 1}`}
                          className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-slate-700"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedOrderId}
                className="mt-6 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Submitting…" : "Submit review"}
              </button>
            </form>
          ) : isCustomer && hasDeliveredOrder ? (
            <p className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
              You have already reviewed this product for all your delivered orders.
            </p>
          ) : isCustomer ? (
            <p className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
              You can review this product after it has been delivered in one of your orders.
            </p>
          ) : (
            <p className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
              <Link href="/login" className="font-semibold text-violet-700 hover:text-violet-900">
                Sign in
              </Link>{" "}
              and place a delivered order to write a verified review.
            </p>
          )}

          <div className="mt-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <p className="font-semibold text-slate-800">No reviews yet</p>
                <p className="mt-1 text-sm text-slate-500">Be the first verified customer to review this product.</p>
              </div>
            ) : (
              reviews.map((review) => (
                <article key={review.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{review.customerName}</p>
                      <p className="text-xs text-slate-500">@{review.customerUsername}</p>
                      <div className="mt-2 flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }, (_, index) => (
                          <Star
                            key={index}
                            size={15}
                            className={index < review.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}
                          />
                        ))}
                        {review.verifiedPurchase && (
                          <span className="ml-2 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                            Verified purchase
                          </span>
                        )}
                      </div>
                    </div>
                    <time className="text-xs text-slate-400" dateTime={review.createdAt}>
                      {new Date(review.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </time>
                  </div>
                  <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-700">
                    {review.description}
                  </p>
                  {review.images.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {review.images.map((image, index) => (
                        <a
                          key={image.publicId}
                          href={image.url}
                          target="_blank"
                          rel="noreferrer"
                          className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200"
                        >
                          <Image
                            src={image.url}
                            alt={`${review.customerName}'s review photo ${index + 1}`}
                            fill
                            unoptimized
                            sizes="96px"
                            className="object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </>
      )}
    </section>
  );
}
