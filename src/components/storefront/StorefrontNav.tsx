"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, LogOut, Package, ShoppingBag, UserRound } from "lucide-react";
import type { SessionUser } from "@/components/Sidebar";
import { readCart } from "@/lib/storefront";

export default function StorefrontNav({ user }: { user?: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const update = () => setCartCount(readCart().reduce((sum, item) => sum + item.quantity, 0));
    update();
    window.addEventListener("storefront-cart-updated", update);
    return () => window.removeEventListener("storefront-cart-updated", update);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  const linkStyle = (href: string) =>
    `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
      pathname === href ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white"><Package size={19} /></span>
          Stock<span className="-ml-2 text-blue-600">Store</span>
        </Link>
        <nav className="flex items-center gap-1">
          <Link href="/" className={linkStyle("/")}><Home size={17} /><span className="hidden sm:inline">Home</span></Link>
          <Link href="/shop" className={linkStyle("/shop")}><ShoppingBag size={17} /><span className="hidden sm:inline">Shop</span></Link>
          {user ? (
            <>
              <Link href="/cart" className={linkStyle("/cart")}><span className="relative"><ShoppingBag size={17} />{cartCount > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] text-white">{cartCount}</span>}</span><span className="hidden sm:inline">Cart</span></Link>
              <Link href="/profile" className={linkStyle("/profile")}><UserRound size={17} /><span className="hidden sm:inline">My account</span></Link>
              <button onClick={logout} title={`Sign out ${user.username}`} className="ml-1 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"><LogOut size={17} /><span className="hidden md:inline">Sign out</span></button>
            </>
          ) : (
            <>
              <Link href="/login" className={linkStyle("/login")}>Sign in</Link>
              <Link href="/register" className="ml-1 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Create account</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
