import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Inventory from "@/models/Inventory";
import Pricing from "@/models/Pricing";
import Product from "@/models/Product";
import User from "@/models/User";
import { requireCustomer, resolveStoreWarehouse } from "@/lib/storefront-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireCustomer();
  if (access.response) return access.response;

  try {
    await connectDB();
    const user = await User.findById(access.user._id).select("wishlist").lean<{
      wishlist?: mongoose.Types.ObjectId[];
    } | null>();
    if (!user) {
      return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
    }

    const wishlistIds = (user.wishlist || []).map(String);
    if (wishlistIds.length === 0) return NextResponse.json({ products: [] });

    const [products, warehouse] = await Promise.all([
      Product.find({
        _id: { $in: wishlistIds },
        isArchived: { $ne: true },
        status: { $ne: "Draft" },
      })
        .select("name description sku category brand images price compareAtPrice")
        .lean(),
      resolveStoreWarehouse(),
    ]);
    const [inventory, pricing] = await Promise.all([
      Inventory.find({ warehouse, productId: { $in: products.map((product) => product._id) } })
        .select("productId onHand reserved")
        .lean(),
      Pricing.find({ productId: { $in: products.map((product) => product._id) } })
        .select("productId prices.Website")
        .lean(),
    ]);

    const stockByProduct = new Map(
      inventory.map((row) => [
        String(row.productId),
        Math.max(0, Number(row.onHand) - Number(row.reserved)),
      ]),
    );
    const priceByProduct = new Map(
      pricing.map((row) => [String(row.productId), Number(row.prices?.Website)]),
    );
    const productById = new Map(
      products.map((product) => [
        String(product._id),
        {
          id: String(product._id),
          name: product.name,
          description: product.description || "",
          sku: product.sku,
          category: product.category,
          brand: product.brand || "",
          image: product.images?.[0]?.url || "",
          price:
            (priceByProduct.get(String(product._id)) || 0) > 0
              ? Number(priceByProduct.get(String(product._id)))
              : Number(product.price),
          compareAtPrice: Number(product.compareAtPrice || 0),
          available: stockByProduct.get(String(product._id)) || 0,
        },
      ]),
    );

    return NextResponse.json({
      products: wishlistIds
        .map((id) => productById.get(id))
        .filter((product) => product !== undefined),
    });
  } catch (error) {
    console.error("GET customer wishlist failed:", error);
    return NextResponse.json({ message: "Unable to load your wishlist." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return updateWishlist(request, "add");
}

export async function DELETE(request: NextRequest) {
  return updateWishlist(request, "remove");
}

async function updateWishlist(request: NextRequest, action: "add" | "remove") {
  const access = await requireCustomer();
  if (access.response) return access.response;

  try {
    const body = await request.json();
    const productId = typeof body.productId === "string" ? body.productId : "";
    if (!mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ message: "Choose a valid product." }, { status: 400 });
    }

    await connectDB();
    if (action === "add") {
      const productExists = await Product.exists({
        _id: productId,
        isArchived: { $ne: true },
        status: { $ne: "Draft" },
      });
      if (!productExists) {
        return NextResponse.json({ message: "This product is no longer available." }, { status: 404 });
      }

      const user = await User.findById(access.user._id).select("wishlist");
      if (!user) {
        return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
      }
      if (!user.wishlist.some((id: mongoose.Types.ObjectId) => String(id) === productId) && user.wishlist.length >= 100) {
        return NextResponse.json({ message: "Your wishlist can contain up to 100 products." }, { status: 409 });
      }
      await User.updateOne(
        { _id: access.user._id },
        { $addToSet: { wishlist: new mongoose.Types.ObjectId(productId) } },
      );
    } else {
      await User.updateOne(
        { _id: access.user._id },
        { $pull: { wishlist: new mongoose.Types.ObjectId(productId) } },
      );
    }

    const user = await User.findById(access.user._id).select("wishlist").lean<{
      wishlist?: mongoose.Types.ObjectId[];
    } | null>();
    return NextResponse.json({ wishlistIds: (user?.wishlist || []).map(String) });
  } catch (error) {
    console.error(`${action === "add" ? "Add to" : "Remove from"} customer wishlist failed:`, error);
    return NextResponse.json({ message: "Unable to update your wishlist." }, { status: 500 });
  }
}
