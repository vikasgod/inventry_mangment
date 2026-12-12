"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Pencil,
  ShoppingBag,
  ShieldCheck,
  Truck,
  UserRound,
} from "lucide-react";
import { money } from "@/lib/storefront";
import WishlistButton from "@/components/storefront/WishlistButton";
import { useWishlist } from "@/components/storefront/WishlistProvider";

type Profile = {
  name: string;
  username: string;
  email: string;
  phone: string;
  address: string;
  pincode: string;
};

type CustomerOrder = {
  _id: string;
  orderNumber: string;
  items: { productId?: string; name: string; quantity: number; total: number; image: string }[];
  totalAmount: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  trackingNumber: string;
  placedAt: string;
  statusHistory: { status: string; note: string; at: string }[];
};

type AccountTab =
  | "dashboard"
  | "orders"
  | "addresses"
  | "wishlist"
  | "profile"
  | "password";

const accountNavigation: {
  id: AccountTab;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "orders", label: "My Orders", icon: Package },
  { id: "addresses", label: "My Addresses", icon: MapPin },
  { id: "wishlist", label: "Wishlist", icon: Heart },
  { id: "profile", label: "Profile Settings", icon: UserRound },
  { id: "password", label: "Change Password", icon: KeyRound },
];

function statusStyle(status: string) {
  if (status === "Delivered") return "bg-emerald-50 text-emerald-700";
  if (status === "Cancelled") return "bg-rose-50 text-rose-700";
  return "bg-violet-50 text-violet-700";
}

export default function ProfilePage() {
  const router = useRouter();
  const {
    products: wishlistProducts,
    loading: wishlistLoading,
    error: wishlistError,
  } = useWishlist();
  const [activeTab, setActiveTab] = useState<AccountTab>("dashboard");
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [profile, setProfile] = useState<Profile>({
    name: "",
    username: "",
    email: "",
    phone: "",
    address: "",
    pincode: "",
  });
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    setOrderPlaced(new URLSearchParams(window.location.search).get("order") === "placed");
    Promise.all([
      fetch("/api/storefront/profile", { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load your profile.");
        setProfile(result.profile);
      }),
      fetch("/api/storefront/orders", { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load your orders.");
        setOrders(result.orders);
      }),
    ])
      .catch((loadError: unknown) =>
        setError(loadError instanceof Error ? loadError.message : "Unable to load your account."),
      )
      .finally(() => setLoading(false));
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/storefront/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to save profile.");
      setProfile(result.profile);
      setMessage("Your profile and delivery address have been saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      const response = await fetch("/api/storefront/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to change your password.");
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordMessage("Your password has been changed.");
    } catch (changeError) {
      setPasswordError(
        changeError instanceof Error ? changeError.message : "Unable to change your password.",
      );
    } finally {
      setChangingPassword(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  const savedAddressCount = profile.address.trim() && profile.pincode.trim() ? 1 : 0;
  const displayName = profile.name || profile.username || "Customer";
  const visibleOrders = activeTab === "dashboard" ? orders.slice(0, 3) : orders;

  function renderOrders() {
    if (loading) {
      return <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />;
    }
    if (visibleOrders.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Package className="mx-auto text-slate-300" size={34} />
          <p className="mt-3 font-semibold text-slate-800">No orders yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Your purchases and delivery updates will appear here.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
          >
            Explore products <ArrowRight size={16} />
          </Link>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {visibleOrders.map((order) => {
          const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
          const currentTrackingStep =
            order.status === "Delivered" ? 3 : order.status === "Shipped" ? 2 : 0;
          const trackingSteps = [
            { label: "Order Placed", icon: ShoppingBag },
            { label: "Shipped", icon: Package },
            { label: "In Transit", icon: Truck },
            { label: "Delivered", icon: CheckCircle2 },
          ];
          return (
            <article
              key={order._id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex -space-x-2">
                    {order.items.slice(0, 2).map((item, index) => (
                      <div
                        key={`${item.name}-${index}`}
                        className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-slate-100"
                      >
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.name}
                            width={56}
                            height={56}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package size={20} className="text-slate-300" />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{order.orderNumber}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {itemCount} {itemCount === 1 ? "item" : "items"} · {money(order.totalAmount)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(order.placedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:flex-col sm:items-end">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(order.status)}`}>
                    {order.status}
                  </span>
                </div>
              </div>
              {order.status === "Cancelled" ? (
                <p className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
                  This order was cancelled and will not be delivered.
                </p>
              ) : (
                <div className="mt-6 rounded-2xl bg-slate-50 px-3 py-5 sm:px-5">
                  <h3 className="mb-5 text-sm font-bold text-slate-800">Track your order</h3>
                  <ol
                    aria-label={`Order progress: ${order.status}`}
                    className="flex w-full"
                  >
                    {trackingSteps.map(({ label, icon: StepIcon }, index) => {
                      const complete = index <= currentTrackingStep;
                      const current = index === currentTrackingStep;
                      return (
                        <li key={label} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
                          {index < trackingSteps.length - 1 && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-1/2 top-5 h-1 w-full ${
                                index < currentTrackingStep ? "bg-sky-300" : "bg-slate-200"
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition sm:h-12 sm:w-12 ${
                              complete
                                ? "border-sky-200 bg-sky-100 text-sky-800"
                                : "border-sky-200 bg-white text-sky-300"
                            } ${current ? "ring-4 ring-sky-100" : ""}`}
                          >
                            <StepIcon size={20} />
                          </span>
                          <span
                            className={`mt-2 px-1 text-[10px] leading-tight sm:text-xs ${
                              current ? "font-bold text-slate-900" : complete ? "font-semibold text-slate-700" : "text-slate-500"
                            }`}
                          >
                            {label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  {order.trackingNumber && (
                    <p className="mt-5 text-center text-xs text-slate-600">
                      Tracking number: <span className="font-semibold text-slate-800">{order.trackingNumber}</span>
                    </p>
                  )}
                  {order.statusHistory?.length > 0 && (
                    <details className="mt-4 border-t border-slate-200 pt-3">
                      <summary className="cursor-pointer text-xs font-semibold text-violet-700">
                        View tracking updates
                      </summary>
                      <ol className="mt-3 space-y-2">
                        {order.statusHistory.map((event, index) => (
                          <li key={`${event.status}-${event.at}-${index}`} className="text-xs text-slate-600">
                            <span className="font-semibold">{event.status}</span>
                            {event.note ? ` — ${event.note}` : ""}
                            {event.at && (
                              <span className="text-slate-400">
                                {" "}({new Date(event.at).toLocaleString("en-IN")})
                              </span>
                            )}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </div>
              )}
              {order.status === "Delivered" && order.items.some((item) => item.productId) && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="text-sm font-semibold text-slate-800">Your order was delivered. Leave a review:</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {order.items.filter((item) => item.productId).map((item, index) => (
                      <Link
                        key={`${item.productId}-${index}`}
                        href={`/shop/${item.productId}#reviews`}
                        className="rounded-lg border border-violet-200 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                      >
                        Review {item.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    );
  }

  function profileForm() {
    return loading ? (
      <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />
    ) : (
      <form
        onSubmit={saveProfile}
        className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6"
      >
        <label className="text-sm font-medium text-slate-700">
          Full name
          <input
            required
            minLength={2}
            maxLength={100}
            value={profile.name}
            onChange={(event) => setProfile({ ...profile, name: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Email
          <input
            required
            type="email"
            value={profile.email}
            onChange={(event) => setProfile({ ...profile, email: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Phone
          <input
            required
            minLength={7}
            maxLength={30}
            value={profile.phone}
            onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Delivery pincode
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={profile.pincode}
            onChange={(event) =>
              setProfile({ ...profile, pincode: event.target.value.replace(/\D/g, "").slice(0, 6) })
            }
            placeholder="6-digit pincode"
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
        </label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          Delivery address
          <textarea
            required
            minLength={8}
            maxLength={500}
            rows={4}
            value={profile.address}
            onChange={(event) => setProfile({ ...profile, address: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          {message ? (
            <p role="status" className="text-sm text-emerald-700">{message}</p>
          ) : <span />}
          <button
            disabled={saving}
            className="rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f6fc]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-9">
        {orderPlaced && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            <CheckCircle2 size={20} /> Your order is placed. Track its progress below.
          </div>
        )}
        {error && (
          <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>
        )}

        <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
          <aside className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-4 border-violet-100 bg-violet-700 text-2xl font-bold text-white">
                {displayName.trim().charAt(0).toUpperCase()}
              </div>
              <h2 className="mt-3 font-bold text-slate-900">{loading ? "Loading…" : displayName}</h2>
              <p className="mt-1 break-all text-xs text-slate-500">{profile.email}</p>
            </div>
            <nav aria-label="My account" className="grid grid-cols-2 gap-1 p-3 sm:grid-cols-3 lg:grid-cols-1">
              {accountNavigation.map(({ id, label, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    setActiveTab(id);
                    setMessage("");
                    setError("");
                  }}
                  aria-current={activeTab === id ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${
                    activeTab === id
                      ? "bg-violet-100 text-violet-800"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon size={18} />
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut size={18} /> Logout
              </button>
            </nav>
          </aside>

          <main className="min-w-0">
            {activeTab === "dashboard" && (
              <>
                <div className="mb-6">
                  <p className="text-sm font-semibold text-violet-700">My Account</p>
                  <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                    Welcome back, {displayName.split(" ")[0]}!
                  </h1>
                  <p className="mt-2 text-sm text-slate-500">
                    Track your orders and manage your account.
                  </p>
                </div>
                <div className="mb-7 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50 to-orange-50 p-5 shadow-sm">
                    <p className="text-sm font-semibold text-slate-700">Total Orders</p>
                    <p className="mt-2 text-3xl font-black text-slate-900">{loading ? "—" : orders.length}</p>
                  </div>
                  <div className="rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-cyan-50 p-5 shadow-sm">
                    <p className="text-sm font-semibold text-slate-700">Wishlist Items</p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {wishlistLoading || wishlistError ? "—" : wishlistProducts.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-green-50 p-5 shadow-sm">
                    <p className="text-sm font-semibold text-slate-700">Saved Addresses</p>
                    <p className="mt-2 text-3xl font-black text-slate-900">{loading ? "—" : savedAddressCount}</p>
                  </div>
                </div>
                <section>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="text-xl font-black text-slate-900">Recent Orders</h2>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab("orders")}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700 hover:text-violet-900"
                      >
                        View all <ArrowRight size={16} />
                      </button>
                    )}
                  </div>
                  {renderOrders()}
                </section>
              </>
            )}

            {activeTab === "orders" && (
              <section>
                <div className="mb-5">
                  <h1 className="text-2xl font-black text-slate-900">My Orders</h1>
                  <p className="mt-1 text-sm text-slate-500">Review purchases and follow delivery updates.</p>
                </div>
                {renderOrders()}
              </section>
            )}

            {activeTab === "addresses" && (
              <section>
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-black text-slate-900">My Addresses</h1>
                    <p className="mt-1 text-sm text-slate-500">Manage your saved delivery address.</p>
                  </div>
                  {!loading && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("profile")}
                      className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-50"
                    >
                      <Pencil size={15} /> Edit address
                    </button>
                  )}
                </div>
                {loading ? (
                  <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
                ) : savedAddressCount ? (
                  <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <MapPin size={18} className="text-violet-700" /> Delivery address
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-800">{displayName}</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{profile.address}</p>
                    <p className="mt-2 text-sm text-slate-600">Pincode: {profile.pincode}</p>
                    <p className="mt-1 text-sm text-slate-600">{profile.phone}</p>
                  </article>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-9 text-center">
                    <MapPin className="mx-auto text-slate-300" size={30} />
                    <p className="mt-3 font-semibold text-slate-800">No delivery address saved</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("profile")}
                      className="mt-4 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                    >
                      Add an address
                    </button>
                  </div>
                )}
              </section>
            )}

            {activeTab === "wishlist" && (
              <section>
                <div className="mb-5">
                  <h1 className="text-2xl font-black text-slate-900">Wishlist</h1>
                  <p className="mt-1 text-sm text-slate-500">
                    {wishlistProducts.length} {wishlistProducts.length === 1 ? "product" : "products"} saved for later.
                  </p>
                </div>
                {wishlistError ? (
                  <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
                    {wishlistError}
                  </p>
                ) : wishlistLoading ? (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 3 }, (_, index) => (
                      <div key={index} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
                    ))}
                  </div>
                ) : wishlistProducts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                    <Heart className="mx-auto text-slate-300" size={34} />
                    <p className="mt-3 font-semibold text-slate-800">Your wishlist is empty</p>
                    <p className="mt-1 text-sm text-slate-500">Browse products and tap the heart to save them here.</p>
                    <Link
                      href="/shop"
                      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                    >
                      Explore products <ArrowRight size={16} />
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {wishlistProducts.map((product) => (
                      <article key={product.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="relative aspect-[4/3] bg-slate-100">
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={product.name}
                              fill
                              unoptimized
                              sizes="(max-width: 640px) 100vw, 33vw"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-sm text-slate-400">
                              Product image
                            </div>
                          )}
                          <WishlistButton
                            product={product}
                            containerClassName="absolute right-3 top-3 z-10"
                          />
                        </div>
                        <div className="p-4">
                          <Link
                            href={`/shop/${product.id}`}
                            className="line-clamp-1 font-semibold text-slate-900 hover:text-violet-700"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-2 font-bold text-slate-900">{money(product.price || 0)}</p>
                          <p className={`mt-2 text-xs ${product.available ? "text-emerald-700" : "text-rose-600"}`}>
                            {product.available ? `${product.available} in stock` : "Currently out of stock"}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "profile" && (
              <section>
                <div className="mb-5">
                  <h1 className="text-2xl font-black text-slate-900">Profile Settings</h1>
                  <p className="mt-1 text-sm text-slate-500">Update your contact and delivery details.</p>
                </div>
                {profileForm()}
              </section>
            )}

            {activeTab === "password" && (
              <section>
                <div className="mb-5">
                  <h1 className="text-2xl font-black text-slate-900">Change Password</h1>
                  <p className="mt-1 text-sm text-slate-500">Use your current password to set a new one.</p>
                </div>
                <form
                  onSubmit={changePassword}
                  className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                >
                  <label className="block text-sm font-medium text-slate-700">
                    Current password
                    <input
                      required
                      type="password"
                      autoComplete="current-password"
                      value={passwords.currentPassword}
                      onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}
                      className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                    />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    New password
                    <input
                      required
                      minLength={10}
                      type="password"
                      autoComplete="new-password"
                      value={passwords.newPassword}
                      onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
                      className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                    />
                    <span className="mt-1 block text-xs text-slate-400">Use at least 10 characters.</span>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Confirm new password
                    <input
                      required
                      minLength={10}
                      type="password"
                      autoComplete="new-password"
                      value={passwords.confirmPassword}
                      onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })}
                      className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                    />
                  </label>
                  {passwordError && <p role="alert" className="text-sm text-rose-700">{passwordError}</p>}
                  {passwordMessage && <p role="status" className="text-sm text-emerald-700">{passwordMessage}</p>}
                  <button
                    disabled={changingPassword}
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                  >
                    <ShieldCheck size={17} /> {changingPassword ? "Updating…" : "Update password"}
                  </button>
                </form>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
