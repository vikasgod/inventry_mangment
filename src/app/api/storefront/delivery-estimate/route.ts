import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import DeliveryEstimate from "@/models/DeliveryEstimate";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const pincode = request.nextUrl.searchParams.get("pincode")?.trim() || "";
  if (!/^\d{6}$/.test(pincode)) {
    return NextResponse.json({ message: "Enter a valid 6-digit pincode." }, { status: 400 });
  }

  try {
    await connectDB();
    const estimate = await DeliveryEstimate.findOne({ pincode })
      .select("pincode days")
      .lean();
    const deliveryEstimate = Array.isArray(estimate) ? estimate[0] : estimate;

    if (!deliveryEstimate) {
      return NextResponse.json(
        { message: "Items cannot be delivered to this pincode. Please change your address or pincode." },
        { status: 404 }
      );
    }

    return NextResponse.json({ pincode: deliveryEstimate.pincode, days: deliveryEstimate.days });
  } catch (error) {
    console.error("GET delivery estimate failed:", error);
    return NextResponse.json({ message: "Unable to check delivery for this pincode." }, { status: 500 });
  }
}
