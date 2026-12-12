"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MapPin, Plus, Save, Trash2, Truck } from "lucide-react";

type DeliveryEstimate = {
  _id: string;
  pincode: string;
  days: number;
};

export default function DeliveryEstimatesPage() {
  const [estimates, setEstimates] = useState<DeliveryEstimate[]>([]);
  const [pincode, setPincode] = useState("");
  const [days, setDays] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingDays, setEditingDays] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadEstimates = useCallback(async () => {
    const response = await fetch("/api/admin/delivery-estimates", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Unable to load delivery estimates.");
    setEstimates(result.estimates);
  }, []);

  useEffect(() => {
    loadEstimates()
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Unable to load delivery estimates."))
      .finally(() => setLoading(false));
  }, [loadEstimates]);

  async function addEstimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/delivery-estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pincode, days }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to add delivery estimate.");
      setPincode("");
      setDays("");
      setMessage(result.message);
      await loadEstimates();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "Unable to add delivery estimate.");
    } finally {
      setSaving(false);
    }
  }

  async function saveEstimate(estimate: DeliveryEstimate) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/delivery-estimates/${estimate._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: editingDays }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to update delivery estimate.");
      setEstimates((current) => current.map((item) => item._id === estimate._id ? result.estimate : item));
      setEditingId("");
      setEditingDays("");
      setMessage(result.message);
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "Unable to update delivery estimate.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEstimate(estimate: DeliveryEstimate) {
    if (!window.confirm(`Delete delivery estimate for ${estimate.pincode}?`)) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/delivery-estimates/${estimate._id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to delete delivery estimate.");
      setEstimates((current) => current.filter((item) => item._id !== estimate._id));
      setMessage(result.message);
    } catch (deleteError: unknown) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete delivery estimate.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-8 flex items-center gap-3">
        <div className="rounded-2xl bg-blue-100 p-3 text-blue-700"><Truck size={23} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Delivery estimates</h1>
          <p className="mt-1 text-sm text-slate-500">Set delivery times for customer pincodes. Estimates appear on product pages.</p>
        </div>
      </header>

      {message && <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Plus size={19} /> Add pincode delivery time</h2>
        <form onSubmit={addEstimate} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-sm font-medium text-slate-700">
            Pincode
            <input
              required
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={pincode}
              onChange={(event) => setPincode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit pincode"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Delivery time (days)
            <input
              required
              type="number"
              min={1}
              step={1}
              value={days}
              onChange={(event) => setDays(event.target.value)}
              placeholder="e.g. 3"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </label>
          <button disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            <Plus size={17} /> {saving ? "Saving…" : "Add estimate"}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Configured pincodes</h2>
        </div>
        {loading ? (
          <p className="px-6 py-8 text-sm text-slate-500">Loading delivery estimates…</p>
        ) : estimates.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <MapPin className="mx-auto text-slate-300" size={32} />
            <p className="mt-3 font-semibold text-slate-800">No delivery estimates yet</p>
            <p className="mt-1 text-sm text-slate-500">Add a pincode and delivery time to show estimates to customers.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {estimates.map((estimate) => (
              <div key={estimate._id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div>
                  <p className="font-semibold text-slate-900">{estimate.pincode}</p>
                  <p className="mt-1 text-sm text-slate-500">Delivery in {estimate.days} {estimate.days === 1 ? "day" : "days"}</p>
                </div>
                <div className="flex items-center gap-2">
                  {editingId === estimate._id ? (
                    <>
                      <input
                        aria-label={`Delivery days for ${estimate.pincode}`}
                        type="number"
                        min={1}
                        step={1}
                        value={editingDays}
                        onChange={(event) => setEditingDays(event.target.value)}
                        className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button type="button" disabled={saving} onClick={() => void saveEstimate(estimate)} aria-label={`Save delivery time for ${estimate.pincode}`} className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-60">
                        <Save size={17} />
                      </button>
                      <button type="button" onClick={() => setEditingId("")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">Cancel</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => { setEditingId(estimate._id); setEditingDays(String(estimate.days)); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Edit</button>
                      <button type="button" onClick={() => void deleteEstimate(estimate)} aria-label={`Delete pincode ${estimate.pincode}`} className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50">
                        <Trash2 size={17} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
