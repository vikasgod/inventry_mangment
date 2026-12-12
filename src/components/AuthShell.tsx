"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar, { type SessionUser } from "@/components/Sidebar";
import StorefrontNav from "@/components/storefront/StorefrontNav";
import { WishlistProvider } from "@/components/storefront/WishlistProvider";
import { permissions, type Permission } from "@/lib/permissions";

const permissionRoutes: Record<(typeof permissions)[number], string> = {
  dashboard: "/crm/dashboard",
  products: "/crm/products",
  inventory: "/crm/inventory",
  listings: "/crm/listings",
  pricing: "/crm/pricing",
  orders: "/crm/orders",
  warehouses: "/crm/warehouses",
  integrations: "/crm/integrations",
  reports: "/crm/reports",
  blogs: "/crm/blogs",
};

function routePermission(pathname: string): Permission | "admin" | null {
  if (pathname === "/crm/dashboard") return "dashboard";
  if (pathname.startsWith("/users")) return "admin";
  if (pathname.startsWith("/delivery-estimates")) return "admin";
  const section = pathname.split("/")[2];
  if (section === "products") return "products";
  if (section === "inventory") return "inventory";
  if (section === "listings") return "listings";
  if (section === "pricing") return "pricing";
  if (section === "orders") return "orders";
  if (section === "warehouses") return "warehouses";
  if (section === "integrations") return "integrations";
  if (section === "reports") return "reports";
  if (section === "blogs") return "blogs";
  return null;
}

export default function AuthShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);
  const isPublicPath = pathname === "/" || pathname === "/shop" || pathname.startsWith("/shop/");

  useEffect(() => {
    let active = true;
    setChecked(pathname === "/login" || pathname === "/register" || isPublicPath);
    if (pathname === "/login" || pathname === "/register") {
      setUser(null);
      return () => { active = false; };
    }

    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          if (isPublicPath) {
            setUser(null);
            setChecked(true);
          } else {
            router.replace("/login");
          }
          return null;
        }
        return (await response.json()).user as SessionUser;
      })
      .then((sessionUser) => {
        if (!active || !sessionUser) return;
        setUser(sessionUser);
        if (isPublicPath) {
          setChecked(true);
          return;
        }
        if (sessionUser.role === "customer") {
          if (!["/cart", "/profile"].includes(pathname)) {
            router.replace("/");
            return;
          }
          setChecked(true);
          return;
        }
        if (["/cart", "/profile"].includes(pathname)) {
          router.replace("/dashboard");
          return;
        }
        const permission = routePermission(pathname);
        const allowed = sessionUser.role === "admin" ||
          permission === null ||
          (permission !== "admin" && sessionUser.permissions.includes(permission));
        if (!allowed) {
          const fallback = permissions.find((item) =>
            sessionUser.role === "admin" || sessionUser.permissions.includes(item)
          );
          router.replace(fallback ? permissionRoutes[fallback] : "/access-denied");
          return;
        }
        setChecked(true);
      })
      .catch(() => {
        if (isPublicPath) {
          setUser(null);
          setChecked(true);
        } else {
          router.replace("/login");
        }
      });

    return () => { active = false; };
  }, [isPublicPath, pathname, router]);

  if (pathname === "/login" || pathname === "/register") return children;
  if (isPublicPath && checked) {
    return (
      <WishlistProvider isCustomer={user?.role === "customer"}>
        <>
          <StorefrontNav user={user?.role === "customer" ? user : undefined} />
          <main className="min-h-screen">{children}</main>
        </>
      </WishlistProvider>
    );
  }
  if (!checked || !user) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Checking access…</div>;
  }

  if (user.role === "customer") {
    return (
      <WishlistProvider isCustomer>
        <>
          <StorefrontNav user={user} />
          <main className="min-h-screen">{children}</main>
        </>
      </WishlistProvider>
    );
  }

  return (
    <>
      <Sidebar user={user} />
      <main className="ml-64 min-h-screen min-w-0">{children}</main>
    </>
  );
}
