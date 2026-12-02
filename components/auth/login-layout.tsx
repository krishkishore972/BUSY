import type { ReactNode } from "react";
import { Boxes, ArrowLeftRight, ClipboardList, MapPin } from "lucide-react";

export function LoginLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto grid min-h-screen w-full max-w-[1600px] lg:grid-cols-2">
    <aside aria-label="About the inventory workspace" className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex xl:p-16">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 size-[32rem] rounded-full border border-white/10" />
      <div className="relative flex items-center gap-3"><Boxes size={28} aria-hidden="true" /><span className="font-semibold tracking-tight">Stock Control</span></div>
      <div className="relative max-w-md space-y-8 py-16">
        <div><p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-primary-foreground/75">Your inventory workspace</p>
          <h2 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">Every movement.<br />A clearer picture.</h2>
          <p className="mt-5 text-sm leading-relaxed text-primary-foreground/85">Keep your catalogue, locations and stock history together, so your team can work from the same records.</p></div>
        <ul className="space-y-4 text-sm">
          <li className="flex items-center gap-3"><MapPin size={18} aria-hidden="true" />Stock across your locations</li>
          <li className="flex items-center gap-3"><ArrowLeftRight size={18} aria-hidden="true" />Receipts, issues and transfers</li>
          <li className="flex items-center gap-3"><ClipboardList size={18} aria-hidden="true" />A permanent, auditable history</li>
        </ul>
      </div>
      <p className="relative text-xs text-primary-foreground/75">Inventory & Stock Control</p>
    </aside>
    <div className="flex min-w-0 flex-col justify-center px-6 py-12 sm:px-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex items-center gap-3 lg:hidden"><span className="rounded-xl bg-primary p-2.5 text-primary-foreground"><Boxes size={24} aria-hidden="true" /></span><span className="font-semibold">Stock Control</span></div>
        {children}
        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">Use the account provided by your inventory manager.<br />Public registration is not available.</p>
      </div>
    </div>
  </div>;
}
