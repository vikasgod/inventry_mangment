"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Package, Truck } from "lucide-react";
import { money } from "@/lib/storefront";

type Profile = { name: string; username: string; email: string; phone: string; address: string; pincode: string };
type CustomerOrder = {
  _id: string;
  orderNumber: string;
  items: { name: string; quantity: number; total: number; image: string }[];
  totalAmount: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  trackingNumber: string;
  placedAt: string;
  statusHistory: { status: string; note: string; at: string }[];
};

export default function ProfilePage() {
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [profile, setProfile] = useState<Profile>({ name: "", username: "", email: "", phone: "", address: "", pincode: "" });
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
    ]).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Unable to load your account."))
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Account</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Your profile & orders</h1>
        <p className="mt-2 text-sm text-slate-500">Update delivery details and see the latest status of your purchases.</p>
      </div>
      {orderPlaced && <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"><CheckCircle2 size={20} />Your order is placed. Track its progress below.</div>}
      {error && <p role="alert" className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Personal details</h2>
          {loading ? <div className="mt-5 h-64 animate-pulse rounded-xl bg-slate-100" /> : <form onSubmit={saveProfile} className="mt-5 space-y-4">
            <label className="block text-sm font-medium text-slate-700">Full name
              <input required minLength={2} maxLength={100} value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Email
              <input required type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Phone
              <input required minLength={7} maxLength={30} value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Delivery address
              <textarea required minLength={8} maxLength={500} rows={4} value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Delivery pincode
              <input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={profile.pincode} onChange={(event) => setProfile({ ...profile, pincode: event.target.value.replace(/\D/g, "").slice(0, 6) })} placeholder="6-digit pincode" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" />
            </label>
            {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
            <button disabled={saving} className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{saving ? "Saving…" : "Save details"}</button>
          </form>}
        </section>
        <section>
          <div className="mb-4 flex items-center gap-2"><Package className="text-blue-600" size={20} /><h2 className="text-xl font-bold text-slate-900">Order history</h2></div>
          {loading ? <div className="h-52 animate-pulse rounded-2xl bg-slate-200" /> : orders.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><Package className="mx-auto text-slate-300" size={32} /><p className="mt-3 font-semibold text-slate-800">No orders yet</p><p className="mt-1 text-sm text-slate-500">Your purchases and delivery updates will appear here.</p></div> : <div className="space-y-4">
            {orders.map((order) => (
              <article key={order._id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-bold text-slate-900">{order.orderNumber}</p><p className="mt-1 text-xs text-slate-500">{new Date(order.placedAt).toLocaleString("en-IN")}</p></div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${order.status === "Delivered" ? "bg-emerald-50 text-emerald-700" : order.status === "Cancelled" ? "bg-red-50 text-red-700" : "bg-blue-50 text-blue-700"}`}>{order.status}</span>
                </div>
                <div className="mt-4 space-y-2 border-y border-slate-100 py-4">
                  {order.items.map((item, index) => <div key={`${item.name}-${index}`} className="flex justify-between gap-3 text-sm"><span className="text-slate-600">{item.name} <span className="text-slate-400">× {item.quantity}</span></span><span className="font-medium text-slate-800">{money(item.total)}</span></div>)}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500"><Truck size={15} />{order.trackingNumber ? `Tracking: ${order.trackingNumber}` : "Delivery status updates appear here"}</div>
                  <div className="text-right"><p className="font-bold text-slate-900">{money(order.totalAmount)}</p><p className="text-xs text-slate-500">{order.paymentMethod} · {order.paymentStatus}</p></div>
                </div>
                {order.statusHistory?.length > 0 && <details className="mt-4 border-t border-slate-100 pt-3"><summary className="cursor-pointer text-xs font-semibold text-blue-700">View status updates</summary><ol className="mt-3 space-y-2">{order.statusHistory.map((event, index) => <li key={`${event.status}-${event.at}-${index}`} className="text-xs text-slate-600"><span className="font-semibold">{event.status}</span> — {event.note} <span className="text-slate-400">({new Date(event.at).toLocaleString("en-IN")})</span></li>)}</ol></details>}
              </article>
            ))}
          </div>}
        </section>
      </div>
    </div>
  );
}
