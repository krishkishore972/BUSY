export const workspaceLinks = [
  { href: "/", label: "Overview", icon: "overview", group: "Workspace" },
  { href: "/stock", label: "Stock & movements", icon: "stock", group: "Workspace" },
  { href: "/alerts", label: "Low-stock alerts", icon: "alerts", group: "Workspace" },
  { href: "/manager/items", label: "Items", icon: "items", group: "Management" },
  { href: "/manager/categories", label: "Categories", icon: "categories", group: "Management" },
  { href: "/manager/locations", label: "Locations", icon: "locations", group: "Management" },
  { href: "/manager/assignments", label: "Staff assignments", icon: "assignments", group: "Management" },
  { href: "/staff/new", label: "Create staff", icon: "staff", group: "Management" },
] as const;

export function navigationForRole(role: string) {
  return workspaceLinks.filter((link) => link.group !== "Management" || role === "MANAGER");
}

export function isActiveRoute(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
