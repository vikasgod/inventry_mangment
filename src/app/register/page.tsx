"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Package } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    phone: "",
    address: "",
    pincode: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to create account.");
      router.replace("/");
      router.refresh();
    } catch (registrationError) {
      setError(registrationError instanceof Error ? registrationError.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
        <div className="mb-7">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white"><Package /></div>
          <h1 className="text-2xl font-bold text-slate-900">Create your customer account</h1>
          <p className="mt-2 text-sm text-slate-500">Sign up to shop products and track your orders.</p>
        </div>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Full name
            <input required minLength={2} maxLength={100} value={form.name} onChange={(event) => update("name", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="name" />
          </label>
          <label className="text-sm font-medium text-slate-700">Username
            <input required minLength={3} maxLength={32} pattern="[a-zA-Z0-9._-]+" value={form.username} onChange={(event) => update("username", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="username" />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Email
            <input required type="email" value={form.email} onChange={(event) => update("email", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="email" />
          </label>
          <label className="text-sm font-medium text-slate-700">Phone
            <input required minLength={7} maxLength={30} value={form.phone} onChange={(event) => update("phone", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="tel" />
          </label>
          <label className="text-sm font-medium text-slate-700">Password
            <input required type="password" minLength={10} value={form.password} onChange={(event) => update("password", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="new-password" />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Delivery address
            <textarea required minLength={8} maxLength={500} rows={3} value={form.address} onChange={(event) => update("address", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="street-address" />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Delivery pincode
            <input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={form.pincode} onChange={(event) => update("pincode", event.target.value.replace(/\D/g, "").slice(0, 6))} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500" autoComplete="postal-code" placeholder="6-digit pincode" />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{error}</p>}
          <button disabled={loading} className="rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:col-span-2">
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">Sign in</Link></p>
      </div>
    </main>
  );
}
