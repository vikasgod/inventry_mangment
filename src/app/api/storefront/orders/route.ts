import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";
import Product from "@/models/Product";
import Inventory from "@/models/Inventory";
import Pricing from "@/models/Pricing";
import Order from "@/models/Order";
import DeliveryEstimate from "@/models/DeliveryEstimate";
import {
  OrderStockError,
  reserveOrderStock,
  reserveVariantStock,
  restoreVariantStock,
  releaseOrderStock,
  type StockAllocation,
} from "@/lib/order-stock";
import { requireCustomer, resolveStoreWarehouse } from "@/lib/storefront-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export async function GET() {
  const access = await requireCustomer();
  if (access.response) return access.response;
  try {
    await connectDB();
    const orders = await Order.find({ customerUserId: access.user._id })
      .select("orderNumber items subtotal shipping discount totalAmount status paymentMethod paymentStatus trackingNumber placedAt statusHistory")
      .sort({ placedAt: -1 })
      .limit(100)
      .lean();
    return NextResponse.json({ orders });
  } catch (error) {
    console.error("GET customer orders failed:", error);
    return NextResponse.json({ message: "Unable to load your orders." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const access = await requireCustomer();
  if (access.response) return access.response;

  let allocations: StockAllocation[] = [];
  let warehouse = "";
  let reservationCreated = false;
  let variantReservationCreated = false;
  try {
    await connectDB();
    const pincode = String(access.user.pincode || "").trim();
    if (!/^\d{6}$/.test(pincode)) {
      return NextResponse.json(
        { message: "Add a valid delivery pincode to your profile before placing an order." },
        { status: 409 }
      );
    }
    const deliveryEstimate = await DeliveryEstimate.findOne({ pincode }).select("_id").lean();
    if (!deliveryEstimate) {
      return NextResponse.json(
        { message: "Items cannot be delivered to this pincode. Please change your address or pincode." },
        { status: 409 }
      );
    }

    const body = await request.json();
    const paymentMethod = body.paymentMethod;
    if (paymentMethod !== "COD" && paymentMethod !== "Razorpay") {
      return NextResponse.json({ message: "Choose Cash on Delivery or Razorpay." }, { status: 400 });
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      return NextResponse.json({ message: "Your cart is empty or contains too many items." }, { status: 400 });
    }
    const requestedLines = new Map<string, { productId: string; variantSku: string; quantity: number }>();
    const requestedByProduct = new Map<string, number>();
    for (const item of body.items) {
      if (!mongoose.isValidObjectId(item?.productId)) {
        return NextResponse.json({ message: "A cart product is no longer valid." }, { status: 400 });
      }
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return NextResponse.json({ message: "Product quantities must be between 1 and 99." }, { status: 400 });
      }
      const id = String(item.productId);
      const variantSku = typeof item.variantSku === "string" ? item.variantSku.trim().toUpperCase() : "";
      const lineKey = `${id}:${variantSku}`;
      const lineQuantity = (requestedLines.get(lineKey)?.quantity || 0) + quantity;
      requestedLines.set(lineKey, { productId: id, variantSku, quantity: lineQuantity });
      const productQuantity = (requestedByProduct.get(id) || 0) + quantity;
      requestedByProduct.set(id, productQuantity);
      if (lineQuantity > 99 || productQuantity > 99) {
        return NextResponse.json({ message: "Product quantities must be between 1 and 99." }, { status: 400 });
      }
    }

    warehouse = await resolveStoreWarehouse();
    const products = await Product.find({
      _id: { $in: [...requestedByProduct.keys()] },
      isArchived: { $ne: true },
      status: { $ne: "Draft" },
    })
      .select("name sku category images price cgstRate sgstRate costPrice variants")
      .lean<{
        _id: mongoose.Types.ObjectId;
        name: string;
        sku: string;
        images?: { url: string }[];
        price: number;
        cgstRate?: number;
        sgstRate?: number;
        costPrice?: number;
        variants?: Array<{
          name: string;
          sku: string;
          price: number;
          stock: number;
          image?: { url?: string };
        }>;
      }[]>();
    if (products.length !== requestedByProduct.size) {
      return NextResponse.json({ message: "One or more products are no longer available on the website." }, { status: 409 });
    }
    const [inventory, pricing] = await Promise.all([
      Inventory.find({
        warehouse,
        productId: { $in: products.map((product) => product._id) },
      }).select("productId onHand reserved").lean(),
      Pricing.find({ productId: { $in: products.map((product) => product._id) } })
        .select("productId prices.Website")
        .lean(),
    ]);
    const availableByProduct = new Map(
      inventory.map((row) => [
        String(row.productId),
        Math.max(0, Number(row.onHand) - Number(row.reserved)),
      ])
    );
    const priceByProduct = new Map(
      pricing.map((row) => [String(row.productId), Number(row.prices?.Website)])
    );
    const productById = new Map(products.map((product) => [String(product._id), product]));
    const items = [...requestedLines.values()].map((line) => {
      const product = productById.get(line.productId)!;
      const productId = String(product._id);
      const quantity = line.quantity;
      const available = availableByProduct.get(productId) || 0;
      if (requestedByProduct.get(productId)! > available) {
        throw new OrderStockError(`Only ${available} unit(s) are currently available for ${product.name}.`);
      }
      const variant = line.variantSku
        ? product.variants?.find((item) => item.sku.trim().toUpperCase() === line.variantSku)
        : undefined;
      if (product.variants?.length && !line.variantSku) {
        throw new OrderStockError(`Choose a variant for ${product.name} before checkout.`);
      }
      if (line.variantSku && !variant) {
        throw new OrderStockError(`The selected variant for ${product.name} is no longer available.`);
      }
      if (variant && quantity > Number(variant.stock)) {
        throw new OrderStockError(`Only ${Number(variant.stock)} unit(s) are available for ${variant.name}.`);
      }
      const websitePrice = priceByProduct.get(productId) || 0;
      const price = variant
        ? Number(variant.price)
        : websitePrice > 0
          ? websitePrice
          : Number(product.price);
      const total = roundMoney(price * quantity);
      return {
        productId: product._id,
        name: variant ? `${product.name} - ${variant.name}` : product.name,
        sku: variant?.sku || product.sku,
        image: variant?.image?.url || product.images?.[0]?.url || "",
        variant: variant?.name || "",
        variantSku: variant?.sku || "",
        price,
        unitCost: Number(product.costPrice) || undefined,
        quantity,
        total,
        discount: 0,
        cgstRate: Number(product.cgstRate || 0),
        sgstRate: Number(product.sgstRate || 0),
      };
    });
    const subtotal = roundMoney(items.reduce((sum, item) => sum + item.total, 0));
    const totalAmount = subtotal;
    const amountInPaise = Math.round(totalAmount * 100);
    const orderNumber = `WEB-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    let razorpayOrderId = "";
    let razorpayKeyId = "";

    if (paymentMethod === "Razorpay") {
      razorpayKeyId = process.env.RAZORPAY_KEY_ID || "";
      const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
      if (!razorpayKeyId || !keySecret) {
        return NextResponse.json({ message: "Online payment is not configured. Please choose Cash on Delivery or contact the store." }, { status: 503 });
      }
      const gatewayResponse = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${razorpayKeyId}:${keySecret}`).toString("base64")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: "INR",
          receipt: orderNumber,
          notes: { customerId: String(access.user._id), orderNumber },
        }),
      });
      const gatewayResult = await gatewayResponse.json();
      if (!gatewayResponse.ok || typeof gatewayResult.id !== "string") {
        console.error("Razorpay order creation failed:", gatewayResult);
        return NextResponse.json({ message: "Unable to start online payment. Please try again or choose Cash on Delivery." }, { status: 502 });
      }
      razorpayOrderId = gatewayResult.id;
    }

    allocations = items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      variantSku: item.variantSku || undefined,
    }));
    await reserveOrderStock(allocations, warehouse);
    reservationCreated = true;
    await reserveVariantStock(allocations);
    variantReservationCreated = true;

    const customer = {
      name: access.user.name || access.user.username,
      email: access.user.email,
      phone: access.user.phone,
      address: access.user.address,
      pincode,
      billingAddress: access.user.address,
      shippingAddress: access.user.address,
    };
    const [order] = await Order.create([{
      orderNumber,
      channel: "Website",
      warehouse,
      customerUserId: access.user._id,
      stockAllocations: allocations,
      inventoryStatus: "reserved",
      customer,
      items,
      subtotal,
      shipping: 0,
      discount: 0,
      totalAmount,
      status: "Pending",
      paymentMethod: paymentMethod === "COD" ? "Cash on Delivery (COD)" : "Razorpay",
      paymentStatus: paymentMethod === "COD" ? "Pending Payment" : "Awaiting Payment",
      ...(razorpayOrderId ? { razorpayOrderId } : {}),
      placedAt: new Date(),
      statusHistory: [{ status: "Pending", note: "Website order placed", at: new Date() }],
    }]);

    return NextResponse.json({
      order: { id: String(order._id), orderNumber: order.orderNumber },
      ...(razorpayOrderId
        ? {
            payment: {
              keyId: razorpayKeyId,
              orderId: razorpayOrderId,
              amount: amountInPaise,
              currency: "INR",
              customer: { name: customer.name, email: customer.email, phone: customer.phone },
            },
          }
        : {}),
    }, { status: 201 });
  } catch (error) {
    if (reservationCreated) {
      try {
        await releaseOrderStock(allocations, warehouse);
      } catch (releaseError) {
        console.error("Failed to release stock after storefront checkout error:", releaseError);
      }
      if (variantReservationCreated) {
        try {
          await restoreVariantStock(allocations);
        } catch (restoreError) {
          console.error("Failed to restore variant stock after storefront checkout error:", restoreError);
        }
      }
    }
    if (error instanceof OrderStockError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    console.error("POST customer checkout failed:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to place your order." },
      { status: 500 }
    );
  }
}
