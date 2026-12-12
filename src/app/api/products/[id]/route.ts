
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { authorizeRequest } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import Product from "@/models/Product";
import Inventory from "@/models/Inventory";

export const runtime = "nodejs";

type Context = {
  params: Promise<{ id: string }>;
};

function getStatus(stock: number, threshold: number) {
  if (stock <= 0) return "Out of Stock";
  if (stock <= threshold) return "Low Stock";
  return "Active";
}

async function findProductId(context: Context) {
  const { id } = await context.params;
  return mongoose.isValidObjectId(id) ? id : null;
}

export async function GET(_request: NextRequest, context: Context) {
  const authorization = await authorizeRequest("products");
  if (authorization) return authorization;

  try {
    const id = await findProductId(context);

    if (!id) {
      return NextResponse.json({ message: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();
    const product = await Product.findOne({ _id: id, isArchived: false });

    if (!product) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error("GET product details failed:", error);
    return NextResponse.json({ message: "Unable to fetch product." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const authorization = await authorizeRequest("products");
  if (authorization) return authorization;

  try {
    const id = await findProductId(context);

    if (!id) {
      return NextResponse.json({ message: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();

    const body = await request.json();
    const allowed = [
      "name",
      "description",
      "category",
      "brand",
      "images",
      "price",
      "compareAtPrice",
      "costPrice",
      "cgstRate",
      "sgstRate",
      "lowStockThreshold",
      "variants",
      "specifications",
      "channels",
    ];

    const update: Record<string, unknown> = {};

    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        update[key] = body[key];
      }
    }

    if (typeof update.name === "string") {
      const name = update.name.trim();
      update.name = name;

      if (!name) {
        return NextResponse.json({ message: "Product name is required." }, { status: 400 });
      }

      update.slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    }

    if (typeof update.category === "string") {
      update.category = update.category.trim();

      if (!update.category) {
        return NextResponse.json({ message: "Category is required." }, { status: 400 });
      }
    }

    for (const key of ["price", "compareAtPrice", "costPrice", "lowStockThreshold", "cgstRate", "sgstRate"]) {
      if (key in update) {
        const value = Number(update[key]);

        const isTaxRate = key === "cgstRate" || key === "sgstRate";
        if (!Number.isFinite(value) || value < 0 || (isTaxRate && value > 100)) {
          return NextResponse.json(
            { message: `${key} must be a valid non-negative number.` },
            { status: 400 }
          );
        }

        update[key] = value;
      }
    }

    if ("images" in update) {
      const images = update.images;

      if (
        !Array.isArray(images) ||
        images.some(
          (image: { url?: string; publicId?: string }) =>
            typeof image.url !== "string" ||
            !image.url.startsWith("https://") ||
            typeof image.publicId !== "string"
        )
      ) {
        return NextResponse.json({ message: "Invalid image data." }, { status: 400 });
      }
    }

    if ("channels" in update) {
      const validChannels = ["Website", "Amazon", "Flipkart", "Meesho"];

      if (
        !Array.isArray(update.channels) ||
        (update.channels as string[]).some((channel) => !validChannels.includes(channel))
      ) {
        return NextResponse.json({ message: "Invalid sales channels." }, { status: 400 });
      }
    }

    if ("variants" in update) {
      if (!Array.isArray(update.variants)) {
        return NextResponse.json({ message: "Variants must be an array." }, { status: 400 });
      }

      const variants = update.variants as Array<{
        name?: string;
        sku?: string;
        price?: number;
        stock?: number;
        attributes?: Record<string, string>;
        color?: string;
        image?: { url?: string; publicId?: string };
      }>;

      const normalizedSkus = variants.map((v) =>
        String(v.sku || "").trim().toUpperCase()
      );

      if (
        variants.some(
          (v) =>
            !String(v.name || "").trim() ||
            !String(v.sku || "").trim() ||
            !Number.isFinite(Number(v.price)) ||
            Number(v.price) < 0 ||
            !Number.isFinite(Number(v.stock ?? 0)) ||
            Number(v.stock ?? 0) < 0
        ) ||
        new Set(normalizedSkus).size !== normalizedSkus.length
      ) {
        return NextResponse.json({ message: "Please check variant names, SKUs, prices and stock." }, { status: 400 });
      }
      if (new Set(normalizedSkus).size !== normalizedSkus.length) {
        return NextResponse.json({ message: "Variant SKUs must be unique within this product." }, { status: 400 });
      }

      const currentProduct = await Product.findById(id).select("sku").lean<{ sku: string } | null>();
      if (currentProduct && normalizedSkus.includes(currentProduct.sku.toUpperCase())) {
        return NextResponse.json({ message: "Variant SKUs must be different from the product SKU." }, { status: 400 });
      }
      if (
        variants.some((variant) =>
          variant.image != null &&
          (typeof variant.image.url !== "string" ||
            !variant.image.url.startsWith("https://") ||
            typeof variant.image.publicId !== "string")
        )
      ) {
        return NextResponse.json({ message: "Variant images must have valid uploaded image URLs." }, { status: 400 });
      }

      update.variants = variants.map((v) => ({
        name: String(v.name).trim(),
        sku: String(v.sku).trim().toUpperCase(),
        price: Number(v.price),
        stock: Number(v.stock ?? 0),
        attributes: v.attributes || (v.color ? { color: String(v.color) } : {}),
        image:
          v.image && typeof v.image.url === "string" && v.image.url.startsWith("https://")
            ? { url: v.image.url, publicId: String(v.image.publicId || "") }
            : { url: "", publicId: "" },
      }));
    }

    if ("specifications" in update) {
      if (!update.specifications || typeof update.specifications !== "object" || Array.isArray(update.specifications)) {
        return NextResponse.json({ message: "Invalid product specifications." }, { status: 400 });
      }
      const spec = update.specifications as Record<string, unknown>;
      const numberOfComp = Number(spec.numberOfComp ?? 0);
      const numberOfPockets = Number(spec.numberOfPockets ?? 0);
      if (
        !Number.isFinite(numberOfComp) ||
        numberOfComp < 0 ||
        !Number.isFinite(numberOfPockets) ||
        numberOfPockets < 0
      ) {
        return NextResponse.json({ message: "Specification counts must be valid non-negative numbers." }, { status: 400 });
      }
      update.specifications = {
        modelName: String(spec.modelName || "").trim(),
        numberOfComp,
        waterResistance: String(spec.waterResistance || "").trim(),
        material: String(spec.material || "").trim(),
        numberOfPockets,
        width: String(spec.width || "").trim(),
        height: String(spec.height || "").trim(),
        closure: String(spec.closure || "").trim(),
        color: String(spec.color || "").trim(),
      };
    }

    const current = await Product.findOne({ _id: id, isArchived: false });

    if (!current) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    if (
      Number(update.cgstRate ?? current.cgstRate ?? 0) +
        Number(update.sgstRate ?? current.sgstRate ?? 0) >
      100
    ) {
      return NextResponse.json(
        { message: "Combined CGST and SGST rate cannot exceed 100%." },
        { status: 400 }
      );
    }

    if (Object.prototype.hasOwnProperty.call(body, "stock")) {
      const currentInventory = await Inventory.aggregate([
        { $match: { productId: current._id } },
        { $group: { _id: null, stock: { $sum: "$onHand" } } },
      ]);
      const inventoryStock = currentInventory[0]?.stock ?? 0;

      if (
        Number(body.stock) !== Number(current.stock) &&
        Number(body.stock) !== inventoryStock
      ) {
        return NextResponse.json(
          {
            message:
              "Manage stock from Inventory so warehouse quantities remain accurate.",
          },
          { status: 400 }
        );
      }
    }

    const nextStock = Number(update.stock ?? current.stock);
    const nextThreshold = Number(
      update.lowStockThreshold ?? current.lowStockThreshold
    );

    update.status = getStatus(nextStock, nextThreshold);

    const product = await Product.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });

    return NextResponse.json({ message: "Product updated successfully.", product });
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ message: "A product with this SKU already exists." }, { status: 409 });
    }

    console.error("PATCH product failed:", error);
    return NextResponse.json({ message: "Unable to update product." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  const authorization = await authorizeRequest("products");
  if (authorization) return authorization;

  try {
    const id = await findProductId(context);

    if (!id) {
      return NextResponse.json({ message: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();

    const product = await Product.findOneAndUpdate(
      { _id: id, isArchived: false },
      { isArchived: true },
      { new: true }
    );

    if (!product) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Product archived successfully." });
  } catch (error) {
    console.error("DELETE product failed:", error);
    return NextResponse.json({ message: "Unable to delete product." }, { status: 500 });
  }
}
