import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import { requireCustomer } from "@/lib/storefront-server";

export async function GET() {
  const access = await requireCustomer();
  if (access.response) return access.response;
  const { user } = access;
  return NextResponse.json({
    profile: {
      name: user.name,
      username: user.username,
      email: user.email,
      phone: user.phone,
      address: user.address,
      pincode: user.pincode || "",
    },
  });
}

export async function PATCH(request: NextRequest) {
  const access = await requireCustomer();
  if (access.response) return access.response;
  const { user } = access;

  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const pincode = String(body.pincode || "").trim();
    if (
      name.length < 2 ||
      name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 7 ||
      phone.length > 30 ||
      address.length < 8 ||
      address.length > 500 ||
      !/^\d{6}$/.test(pincode)
    ) {
      return NextResponse.json({ message: "Enter valid profile and delivery details." }, { status: 400 });
    }

    await connectDB();
    const duplicateEmail = await User.exists({
      email,
      _id: { $ne: user._id },
    });
    if (duplicateEmail) {
      return NextResponse.json({ message: "That email is already in use." }, { status: 409 });
    }
    const updated = await User.findByIdAndUpdate(
      user._id,
      { $set: { name, email, phone, address, pincode } },
      { new: true, runValidators: true }
    ).select("name username email phone address pincode");
    if (!updated) {
      return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
    }
    return NextResponse.json({ profile: updated });
  } catch (error) {
    console.error("Update customer profile failed:", error);
    return NextResponse.json({ message: "Unable to update your profile." }, { status: 500 });
  }
}
