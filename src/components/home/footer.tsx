import Link from "next/link";
import { ArrowUpRight, Package, ShieldCheck, Truck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 border-b border-white/10 pb-10 md:grid-cols-[1.3fr_0.7fr_0.7fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600"><Package size={19} /></span>
              Stock<span className="-ml-2 text-blue-400">Store</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">
              Thoughtful picks, a smooth checkout, and clear updates from order to delivery.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/" className="transition hover:text-white">Home</Link></li>
              <li><Link href="/shop" className="transition hover:text-white">Shop all products</Link></li>
              <li><Link href="/cart" className="transition hover:text-white">Your cart</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Shop with confidence</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-blue-400" /> Secure customer account</li>
              <li className="flex items-center gap-2"><Truck size={16} className="text-blue-400" /> Order status updates</li>
              <li><Link href="/register" className="inline-flex items-center gap-1 text-slate-300 transition hover:text-white">Create an account <ArrowUpRight size={14} /></Link></li>
            </ul>
          </div>
        </div>
        <div className="flex flex-col gap-3 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} StockStore. All rights reserved.</p>
          <Link href="/login" className="transition hover:text-slate-300">Customer sign in</Link>
        </div>
      </div>
    </footer>
  );
}
