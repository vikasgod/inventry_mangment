import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import { requireCustomer } from "@/lib/storefront-server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const access = await requireCustomer();
  if (access.response) return access.response;

  try {
    const body = await request.json();
    const internalOrderId = String(body.orderId || "");
    const gatewayOrderId = String(body.razorpay_order_id || "");
    const paymentId = String(body.razorpay_payment_id || "");
    const signature = String(body.razorpay_signature || "");
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
    if (
      !mongoose.isValidObjectId(internalOrderId) ||
      !gatewayOrderId ||
      !paymentId ||
      !signature ||
      !keySecret
    ) {
      return NextResponse.json({ message: "Invalid payment verification request." }, { status: 400 });
    }

    const expected = createHmac("sha256", keySecret)
      .update(`${gatewayOrderId}|${paymentId}`)
      .digest();
    let supplied: Buffer;
    try {
      supplied = Buffer.from(signature, "hex");
    } catch {
      return NextResponse.json({ message: "Payment signature is invalid." }, { status: 400 });
    }
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      return NextResponse.json({ message: "Payment signature is invalid." }, { status: 400 });
    }

    await connectDB();
    const order = await Order.findOne({
      _id: internalOrderId,
      customerUserId: access.user._id,
      channel: "Website",
      razorpayOrderId: gatewayOrderId,
    });
    if (!order) {
      return NextResponse.json({ message: "Order not found for this payment." }, { status: 404 });
    }
    if (order.paymentStatus === "Paid" && order.razorpayPaymentId === paymentId) {
      return NextResponse.json({ success: true, orderNumber: order.orderNumber });
    }
    if (order.status !== "Pending" || order.paymentStatus !== "Awaiting Payment") {
      return NextResponse.json({ message: "This order is no longer awaiting payment." }, { status: 409 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID || "";
    const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
    const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: authorization },
    });
    const payment = await paymentResponse.json();
    const expectedAmount = Math.round(Number(order.totalAmount) * 100);
    if (
      !paymentResponse.ok ||
      payment.order_id !== gatewayOrderId ||
      Number(payment.amount) !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      return NextResponse.json({ message: "Payment details do not match this order." }, { status: 400 });
    }

    let finalPayment = payment;
    if (payment.status === "authorized") {
      const captureResponse = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
        {
          method: "POST",
          headers: { Authorization: authorization, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: expectedAmount, currency: "INR" }),
        }
      );
      finalPayment = await captureResponse.json();
      if (!captureResponse.ok) {
        console.error("Razorpay payment capture failed:", finalPayment);
        return NextResponse.json({ message: "Payment was authorized but could not be captured. Please contact the store." }, { status: 502 });
      }
    }
    if (finalPayment.status !== "captured") {
      return NextResponse.json({ message: "Payment has not been captured." }, { status: 409 });
    }

    const updated = await Order.updateOne(
      {
        _id: order._id,
        customerUserId: access.user._id,
        status: "Pending",
        paymentStatus: "Awaiting Payment",
        razorpayOrderId: gatewayOrderId,
      },
      {
        $set: { paymentStatus: "Paid", razorpayPaymentId: paymentId },
        $push: {
          statusHistory: {
            status: "Pending",
            note: "Razorpay payment captured",
            at: new Date(),
          },
        },
      }
    );
    if (updated.modifiedCount !== 1) {
      return NextResponse.json({ message: "Order changed while payment was being verified. Refresh your orders." }, { status: 409 });
    }
    return NextResponse.json({ success: true, orderNumber: order.orderNumber });
  } catch (error) {
    console.error("Razorpay payment verification failed:", error);
    return NextResponse.json({ message: "Unable to verify this payment." }, { status: 500 });
  }
}
