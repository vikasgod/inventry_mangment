import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Product from "@/models/Product";
import Inventory from "@/models/Inventory";
import Pricing from "@/models/Pricing";
import { resolveStoreWarehouse } from "@/lib/storefront-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const includeUnavailable = request.nextUrl.searchParams.get("includeUnavailable") === "true";
    await connectDB();
    const warehouse = await resolveStoreWarehouse();
    const [products, inventory] = await Promise.all([
      Product.find({
        isArchived: { $ne: true },
        status: { $ne: "Draft" },
      })
        .select("name description sku category brand images price compareAtPrice stock specifications variants")
        .sort({ createdAt: -1 })
        .lean(),
      Inventory.find({ warehouse }).select("productId onHand reserved").lean(),
    ]);
    const stockByProduct = new Map(
      inventory.map((row) => [
        String(row.productId),
        Math.max(0, Number(row.onHand) - Number(row.reserved)),
      ])
    );
    const pricing = await Pricing.find({
      productId: { $in: products.map((product) => product._id) },
    })
      .select("productId prices.Website")
      .lean();
    const websitePriceByProduct = new Map(
      pricing.map((price) => [
        String(price.productId),
        Number(price.prices?.Website),
      ])
    );
    const result = products
      .map((product) => ({
        id: String(product._id),
        name: product.name,
        description: product.description || "",
        sku: product.sku,
        category: product.category,
        brand: product.brand || "",
        specifications: product.specifications || {},
        variants: (product.variants || []).map((variant: any) => ({
          id: String(variant._id || ""),
          name: variant.name,
          sku: variant.sku,
          price: Number(variant.price),
          stock: Number(variant.stock),
          color: variant.attributes?.color || variant.color || "",
          image: variant.image?.url || "",
        })),
        image: product.images?.[0]?.url || "",
        images: product.images?.map((image:any) => image.url).filter(Boolean) || [],
        price:
          (websitePriceByProduct.get(String(product._id)) || 0) > 0
            ? Number(websitePriceByProduct.get(String(product._id)))
            : Number(product.price),
        compareAtPrice: Number(product.compareAtPrice || 0),
        available: stockByProduct.get(String(product._id)) || 0,
      }))
      .filter((product) => includeUnavailable || product.available > 0);

    return NextResponse.json({ products: result });
  } catch (error) {
    console.error("GET storefront catalog failed:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to load products." },
      { status: 500 }
    );
  }
}
