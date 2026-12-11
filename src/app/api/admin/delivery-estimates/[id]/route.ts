import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { authorizeAdmin } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import DeliveryEstimate from "@/models/DeliveryEstimate";

export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: NextRequest, { params }: Context) {
  const authorization = await authorizeAdmin();
  if (authorization) return authorization;

  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid delivery estimate ID." }, { status: 400 });
    }
    const body = await request.json();
    const days = Number(body.days);
    if (!Number.isInteger(days) || days < 1) {
      return NextResponse.json({ message: "Delivery days must be a positive whole number." }, { status: 400 });
    }

    await connectDB();
    const estimate = await DeliveryEstimate.findByIdAndUpdate(
      id,
      { $set: { days } },
      { new: true, runValidators: true }
    ).select("pincode days");
    if (!estimate) {
      return NextResponse.json({ message: "Delivery estimate not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Delivery estimate updated.", estimate });
  } catch (error) {
    console.error("PATCH admin delivery estimate failed:", error);
    return NextResponse.json({ message: "Unable to update delivery estimate." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  const authorization = await authorizeAdmin();
  if (authorization) return authorization;

  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid delivery estimate ID." }, { status: 400 });
    }

    await connectDB();
    const estimate = await DeliveryEstimate.findByIdAndDelete(id);
    if (!estimate) {
      return NextResponse.json({ message: "Delivery estimate not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Delivery estimate deleted." });
  } catch (error) {
    console.error("DELETE admin delivery estimate failed:", error);
    return NextResponse.json({ message: "Unable to delete delivery estimate." }, { status: 500 });
  }
}
