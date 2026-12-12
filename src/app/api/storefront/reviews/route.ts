import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";
import { getAuthenticatedUser } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import Product from "@/models/Product";
import ProductReview from "@/models/ProductReview";
import { requireCustomer } from "@/lib/storefront-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId") || "";
  if (!mongoose.isValidObjectId(productId)) {
    return NextResponse.json({ message: "Choose a valid product." }, { status: 400 });
  }

  try {
    await connectDB();
    const productObjectId = new mongoose.Types.ObjectId(productId);
    const [reviews, summary, customer] = await Promise.all([
      ProductReview.find({ productId: productObjectId })
        .select("customerName customerUsername orderId rating description images verifiedPurchase createdAt")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      ProductReview.aggregate([
        { $match: { productId: productObjectId } },
        { $group: { _id: null, count: { $sum: 1 }, averageRating: { $avg: "$rating" } } },
      ]),
      getAuthenticatedUser(),
    ]);

    let eligibleOrders: { id: string; orderNumber: string; placedAt: Date }[] = [];
    let hasDeliveredOrder = false;
    if (customer?.role === "customer") {
      const [orders, reviewedOrderIds] = await Promise.all([
        Order.find({
          customerUserId: customer._id,
          status: "Delivered",
          items: { $elemMatch: { productId: productObjectId } },
        })
          .select("orderNumber placedAt")
          .sort({ placedAt: -1 })
          .lean<{ _id: mongoose.Types.ObjectId; orderNumber: string; placedAt: Date }[]>(),
        ProductReview.distinct("orderId", {
          productId: productObjectId,
          customerUserId: customer._id,
        }),
      ]);
      hasDeliveredOrder = orders.length > 0;
      const reviewedIds = new Set(reviewedOrderIds.map(String));
      eligibleOrders = orders
        .filter((order) => !reviewedIds.has(String(order._id)))
        .map((order) => ({
          id: String(order._id),
          orderNumber: order.orderNumber,
          placedAt: order.placedAt,
        }));
    }

    return NextResponse.json({
      reviews: reviews.map((review) => ({
        id: String(review._id),
        customerName: review.customerName,
        customerUsername: review.customerUsername,
        rating: review.rating,
        description: review.description,
        images: review.images,
        verifiedPurchase: review.verifiedPurchase,
        createdAt: review.createdAt,
      })),
      totalReviews: Number(summary[0]?.count || 0),
      averageRating: Number(summary[0]?.averageRating || 0),
      eligibleOrders,
      hasDeliveredOrder,
    });
  } catch (error) {
    console.error("GET storefront product reviews failed:", error);
    return NextResponse.json({ message: "Unable to load product reviews." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const access = await requireCustomer();
  if (access.response) return access.response;

  const uploadedImages: { url: string; publicId: string }[] = [];
  try {
    const formData = await request.formData();
    const productId = String(formData.get("productId") || "");
    const orderId = String(formData.get("orderId") || "");
    const rating = Number(formData.get("rating"));
    const description = String(formData.get("description") || "").trim();

    if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(orderId)) {
      return NextResponse.json({ message: "Choose a valid delivered order and product." }, { status: 400 });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ message: "Select a rating from 1 to 5 stars." }, { status: 400 });
    }
    if (description.length < 10 || description.length > 2000) {
      return NextResponse.json(
        { message: "Review description must be between 10 and 2,000 characters." },
        { status: 400 },
      );
    }

    const imageEntries = formData.getAll("images");
    const imageFiles = imageEntries.filter((entry): entry is File => entry instanceof File);
    if (imageFiles.length !== imageEntries.length) {
      return NextResponse.json({ message: "Review images must be valid image files." }, { status: 400 });
    }
    if (imageFiles.length > MAX_IMAGES) {
      return NextResponse.json({ message: `You can upload up to ${MAX_IMAGES} review images.` }, { status: 400 });
    }
    for (const file of imageFiles) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_IMAGE_SIZE) {
        return NextResponse.json(
          { message: "Review images must be JPG, PNG or WebP and 5 MB or less each." },
          { status: 400 },
        );
      }
    }

    await connectDB();
    const productObjectId = new mongoose.Types.ObjectId(productId);
    const orderObjectId = new mongoose.Types.ObjectId(orderId);
    const [productExists, deliveredOrder, existingReview] = await Promise.all([
      Product.exists({ _id: productObjectId, isArchived: { $ne: true }, status: { $ne: "Draft" } }),
      Order.exists({
        _id: orderObjectId,
        customerUserId: access.user._id,
        status: "Delivered",
        items: { $elemMatch: { productId: productObjectId } },
      }),
      ProductReview.exists({
        productId: productObjectId,
        customerUserId: access.user._id,
        orderId: orderObjectId,
      }),
    ]);
    if (!productExists) {
      return NextResponse.json({ message: "This product is no longer available for review." }, { status: 404 });
    }
    if (!deliveredOrder) {
      return NextResponse.json(
        { message: "You can review this product only after its order has been delivered." },
        { status: 403 },
      );
    }
    if (existingReview) {
      return NextResponse.json({ message: "You have already reviewed this product for that order." }, { status: 409 });
    }

    for (const file of imageFiles) {
      const bytes = Buffer.from(await file.arrayBuffer());
      const dataUri = `data:${file.type};base64,${bytes.toString("base64")}`;
      const upload = await cloudinary.uploader.upload(dataUri, {
        folder: "inventory-crm/reviews",
        resource_type: "image",
      });
      uploadedImages.push({ url: upload.secure_url, publicId: upload.public_id });
    }

    const review = await ProductReview.create({
      productId: productObjectId,
      customerUserId: access.user._id,
      customerName: access.user.name || access.user.username,
      customerUsername: access.user.username,
      orderId: orderObjectId,
      rating,
      description,
      images: uploadedImages,
      verifiedPurchase: true,
    });

    return NextResponse.json(
      {
        review: {
          id: String(review._id),
          customerName: review.customerName,
          customerUsername: review.customerUsername,
          rating: review.rating,
          description: review.description,
          images: review.images,
          verifiedPurchase: review.verifiedPurchase,
          createdAt: review.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return NextResponse.json({ message: "You have already reviewed this product for that order." }, { status: 409 });
    }
    if (uploadedImages.length) {
      await Promise.all(
        uploadedImages.map(async (image) => {
          try {
            await cloudinary.uploader.destroy(image.publicId);
          } catch (cleanupError) {
            console.error("Failed to clean up an unused customer review image:", cleanupError);
          }
        }),
      );
    }
    console.error("POST storefront product review failed:", error);
    return NextResponse.json({ message: "Unable to submit your review." }, { status: 500 });
  }
}
