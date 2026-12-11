import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import DeliveryEstimate from "@/models/DeliveryEstimate";

export const dynamic = "force-dynamic";

export async function GET() {
  const authorization = await authorizeAdmin();
  if (authorization) return authorization;

  try {
    await connectDB();
    const estimates = await DeliveryEstimate.find({})
      .select("pincode days createdAt")
      .sort({ pincode: 1 })
      .lean();
    return NextResponse.json({ estimates });
  } catch (error) {
    console.error("GET admin delivery estimates failed:", error);
    return NextResponse.json({ message: "Unable to load delivery estimates." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authorization = await authorizeAdmin();
  if (authorization) return authorization;

  try {
    const body = await request.json();
    const pincode = String(body.pincode ?? "").trim();
    const days = Number(body.days);
    if (!/^\d{6}$/.test(pincode) || !Number.isInteger(days) || days < 1) {
      return NextResponse.json(
        { message: "Enter a valid 6-digit pincode and a delivery time of at least 1 day." },
        { status: 400 }
      );
    }

    await connectDB();
    const estimate = await DeliveryEstimate.create({ pincode, days });
    return NextResponse.json(
      { message: "Delivery estimate added.", estimate: { _id: estimate._id, pincode, days } },
      { status: 201 }
    );
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return NextResponse.json({ message: "An estimate already exists for this pincode." }, { status: 409 });
    }
    console.error("POST admin delivery estimate failed:", error);
    return NextResponse.json({ message: "Unable to add delivery estimate." }, { status: 500 });
  }
}
