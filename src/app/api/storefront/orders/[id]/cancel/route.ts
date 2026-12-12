import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import {
  releaseOrderStock,
  reserveVariantStock,
  restoreVariantStock,
  type StockAllocation,
} from "@/lib/order-stock";
import { requireCustomer } from "@/lib/storefront-server";

type Context = { params: Promise<{ id: string }> };
type CancelOrderSnapshot = {
  _id: mongoose.Types.ObjectId;
  stockAllocations: { productId: mongoose.Types.ObjectId; quantity: number; variantSku?: string }[];
  warehouse: string;
};

export async function POST(_request: NextRequest, context: Context) {
  const access = await requireCustomer();
  if (access.response) return access.response;
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ message: "Order not found." }, { status: 404 });
    }
    const order = await Order.findOne({
      _id: id,
      customerUserId: access.user._id,
      paymentMethod: "Razorpay",
      paymentStatus: "Awaiting Payment",
      status: "Pending",
      inventoryStatus: "reserved",
    }).lean<CancelOrderSnapshot | null>();
    if (!order) {
      return NextResponse.json({ message: "This payment can no longer be cancelled." }, { status: 409 });
    }
    const updated = await Order.updateOne(
      {
        _id: order._id,
        customerUserId: access.user._id,
        paymentStatus: "Awaiting Payment",
        status: "Pending",
        inventoryStatus: "reserved",
      },
      {
        $set: {
          status: "Cancelled",
          paymentStatus: "Payment Cancelled",
          inventoryStatus: "released",
        },
        $push: {
          statusHistory: {
            status: "Cancelled",
            note: "Online payment was dismissed or failed",
            at: new Date(),
          },
        },
      }
    );
    if (updated.modifiedCount !== 1) {
      return NextResponse.json({ message: "Order changed. Refresh your orders." }, { status: 409 });
    }
    const allocations: StockAllocation[] = order.stockAllocations.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      variantSku: item.variantSku || undefined,
    }));
    let variantRestored = false;
    try {
      await restoreVariantStock(allocations);
      variantRestored = true;
      await releaseOrderStock(allocations, order.warehouse);
    } catch (releaseError) {
      if (variantRestored) {
        await reserveVariantStock(allocations);
      }
      await Order.updateOne(
        {
          _id: order._id,
          status: "Cancelled",
          paymentStatus: "Payment Cancelled",
          inventoryStatus: "released",
        },
        {
          $set: {
            status: "Pending",
            paymentStatus: "Awaiting Payment",
            inventoryStatus: "reserved",
          },
          $pull: { statusHistory: { note: "Online payment was dismissed or failed" } },
        }
      );
      throw releaseError;
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cancel pending customer payment failed:", error);
    return NextResponse.json({ message: "Unable to cancel this payment attempt." }, { status: 500 });
  }
}
