import { getAuthenticatedUser } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import Warehouse from "@/models/Warehouse";
import { NextResponse } from "next/server";

export async function requireCustomer() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json({ message: "Authentication required." }, { status: 401 }),
    };
  }
  if (user.role !== "customer") {
    return {
      user: null,
      response: NextResponse.json({ message: "Customer account required." }, { status: 403 }),
    };
  }
  return { user, response: null };
}

export async function resolveStoreWarehouse() {
  await connectDB();
  const requestedName = process.env.DEFAULT_ORDER_WAREHOUSE?.trim();
  const warehouse = requestedName
    ? await Warehouse.findOne({ name: requestedName, status: "Active" }).lean<{ name: string } | null>()
    : await Warehouse.findOne({ status: "Active" }).sort({ createdAt: 1 }).lean<{ name: string } | null>();
  if (!warehouse) {
    throw new Error(
      requestedName
        ? `Active warehouse "${requestedName}" was not found.`
        : "No active warehouse is available for online orders."
    );
  }
  return warehouse.name;
}
