"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import {
  Boxes, LayoutDashboard, ArrowLeftRight, Bell, Package, Tags, MapPin,
  Users, UserPlus, Menu, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoutForm } from "@/app/logout-form";
import { isActiveRoute, navigationForRole } from "@/lib/navigation";

const icons = {
  overview: LayoutDashboard, stock: ArrowLeftRight, alerts: Bell, items: Package,
  categories: Tags, locations: MapPin, assignments: Users, staff: UserPlus,
};

export function WorkspaceShell({ user, alertCount, children }: {
  user: { name: string; email: string; role: string };
  alertCount: number | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // A modal left open while resizing would block the desktop sidebar.
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  useEffect(() => {
    drawer.current?.close();
  }, [pathname]);
  const links = navigationForRole(user.role);
  const active = links.find((link) => isActiveRoute(pathname, link.href));
  const close = () => drawer.current?.close();
  const brand = <Link href="/" onClick={close} className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
    <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Boxes size={22} aria-hidden="true" /></span>
    <span><span className="block text-base font-semibold tracking-tight">Stock Control</span>
      <span className="block text-xs text-muted-foreground">Inventory workspace</span></span>
  </Link>;
  const navigation = (label: string) => <nav aria-label={label} className="space-y-7">
    {(["Workspace", "Management"] as const).map((group) => {
      const entries = links.filter((link) => link.group === group);
      return entries.length > 0 && <div key={group}>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{group}</p>
        <ul className="space-y-1">{entries.map((link) => {
          const Icon = icons[link.icon];
          const selected = isActiveRoute(pathname, link.href);
          return <li key={link.href}><Link href={link.href} onClick={close}
            aria-current={selected ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring ${selected ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
            <Icon size={18} aria-hidden="true" /><span>{link.label}</span>
            {link.href === "/alerts" && <span className="ml-auto rounded-md border bg-background px-1.5 py-0.5 text-xs tabular-nums"
              aria-label={alertCount === null ? "Alert count unavailable" : `${alertCount} visible low-stock alerts`}>
              {alertCount === null ? "N/A" : alertCount}
            </span>}
          </Link></li>;
        })}</ul>
      </div>;
    })}
  </nav>;
  const account = <div className="space-y-3 border-t pt-4">
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{user.name.trim().slice(0, 1).toUpperCase() || "U"}</span>
      <div className="min-w-0"><p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p></div>
    </div>
    <p className="text-xs text-muted-foreground">{user.role === "MANAGER" ? "Inventory manager" : "Warehouse staff"}</p>
    <LogoutForm />
  </div>;

  return <div className="min-h-screen lg:pl-64">
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r bg-card p-5 lg:flex">
      <div className="mb-9">{brand}</div>
      <div className="min-h-0 flex-1 overflow-y-auto">{navigation("Inventory navigation")}</div>
      <div className="pt-5">{account}</div>
    </aside>
    <header className="flex min-h-18 items-center justify-between gap-4 border-b bg-card px-4 sm:px-8">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open navigation"
          aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Menu aria-hidden="true" /></Button>
        <div><p className="text-xs text-muted-foreground">Inventory & Stock Control</p>
          <p className="text-sm font-semibold">{active?.label ?? "Workspace"}</p></div>
      </div>
      <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{user.role === "MANAGER" ? "Manager" : "Staff"}</span>
    </header>
    <dialog ref={drawer} aria-label="Navigation menu"
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[90vw] border-r bg-card p-5 text-foreground backdrop:bg-black/40">
      <div className="flex h-full flex-col gap-6">
        <div className="flex items-center justify-between gap-2">{brand}
          <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={close}><X aria-hidden="true" /></Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{navigation("Mobile inventory navigation")}</div>
        {account}
      </div>
    </dialog>
    <div id="workspace-content" tabIndex={-1} className="min-w-0 outline-none">{children}</div>
  </div>;
}
