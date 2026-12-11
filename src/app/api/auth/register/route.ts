import { NextRequest, NextResponse } from "next/server";
import { createPasswordHash, setSessionCookie } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const username = String(body.username || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const pincode = String(body.pincode || "").trim();
    const password = String(body.password || "");

    if (
      username.length < 3 ||
      username.length > 32 ||
      !/^[a-z0-9._-]+$/.test(username) ||
      name.length < 2 ||
      name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 7 ||
      phone.length > 30 ||
      address.length < 8 ||
      address.length > 500 ||
      !/^\d{6}$/.test(pincode) ||
      password.length < 10
    ) {
      return NextResponse.json(
        { message: "Enter valid account details. Password must be at least 10 characters." },
        { status: 400 }
      );
    }

    await connectDB();
    const existing = await User.findOne({
      $or: [{ username }, { email }],
    }).select("_id");
    if (existing) {
      return NextResponse.json(
        { message: "That username or email is already registered." },
        { status: 409 }
      );
    }

    const user = await User.create({
      username,
      name,
      email,
      phone,
      address,
      pincode,
      passwordHash: await createPasswordHash(password),
      role: "customer",
      permissions: [],
    });

    const response = NextResponse.json(
      { user: { username: user.username, role: user.role } },
      { status: 201 }
    );
    setSessionCookie(response, String(user._id));
    return response;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return NextResponse.json(
        { message: "That username or email is already registered." },
        { status: 409 }
      );
    }
    console.error("Customer registration failed:", error);
    return NextResponse.json(
      { message: "Unable to create your account." },
      { status: 500 }
    );
  }
}
