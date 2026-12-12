import { NextRequest, NextResponse } from "next/server";
import { createPasswordHash, verifyPassword } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import { requireCustomer } from "@/lib/storefront-server";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest) {
  const access = await requireCustomer();
  if (access.response) return access.response;

  try {
    const body = await request.json();
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword || newPassword.length < 10 || newPassword.length > 200) {
      return NextResponse.json(
        { message: "Enter your current password and a new password of at least 10 characters." },
        { status: 400 },
      );
    }

    await connectDB();
    const user = await User.findById(access.user._id).select("+passwordHash");
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      return NextResponse.json({ message: "Your current password is incorrect." }, { status: 401 });
    }

    user.passwordHash = await createPasswordHash(newPassword);
    await user.save();
    return NextResponse.json({ message: "Password updated." });
  } catch (error) {
    console.error("Change customer password failed:", error);
    return NextResponse.json({ message: "Unable to change your password." }, { status: 500 });
  }
}
