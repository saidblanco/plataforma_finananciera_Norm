import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import {
  LayoutDashboard,
  TrendingUp,
  Receipt,
  BarChart2,
  Upload,
  Settings,
  LogOut,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";

type NavChild = { name: string; href: string };
type NavItem = {
  name: string;
  href?: string;
  icon: React.ElementType;
  show: boolean;
  children?: NavChild[];
};

function SidebarSection({ item, location }: { item: NavItem; location: string }) {
  const isActive = (href: string) => location === href || location.startsWith(href + "/");
  const hasActiveChild = item.children?.some(c => isActive(c.href));
  const [open, setOpen] = useState(hasActiveChild ?? true);

  if (item.href) {
    return (
      <Link
        href={item.href}
        className={cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          isActive(item.href) ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/80"
        )}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {item.name}
      </Link>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50 hover:bg-sidebar-accent/50 transition-colors mt-2"
      >
        <div className="flex items-center gap-2">
          <item.icon className="h-4 w-4" />
          {item.name}
        </div>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
      {open && item.children && (
        <div className="grid gap-1 pl-4 mt-1">
          {item.children.map((child, i) => (
            <Link
              key={i}
              href={child.href}
              className={cn(
                "flex items-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                isActive(child.href)
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70"
              )}
            >
              {child.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const [location] = useLocation();
  const { hasRole, user, logout } = useAuth();

  const navigation: NavItem[] = [
    {
      name: "Resumen",
      href: "/",
      icon: LayoutDashboard,
      show: true,
    },
    {
      name: "Ventas",
      icon: TrendingUp,
      show: true,
      children: [
        { name: "Registro de Ventas", href: "/ventas/ventas" },
        { name: "Cumplimiento Ventas", href: "/ventas/cumplimiento" },
      ],
    },
    {
      name: "Costos y Gastos",
      icon: Receipt,
      show: true,
      children: [
        { name: "Ingresos y Egresos", href: "/costos/ingresos-egresos" },
        { name: "Cobros y Pagos", href: "/costos/cobros-pagos" },
        { name: "Cumplimiento Costos", href: "/costos/cumplimiento" },
      ],
    },
    {
      name: "Reportes Financieros",
      icon: BarChart2,
      show: true,
      children: [
        { name: "P&G", href: "/reportes/pyg" },
        { name: "Flujo de Caja", href: "/reportes/flujo" },
      ],
    },
    {
      name: "Cargas",
      icon: Upload,
      show: true,
      children: [
        { name: "Maestro de Clientes", href: "/cargas/clientes" },
        { name: "Soluciones", href: "/cargas/soluciones" },
        { name: "Presupuesto de Ventas", href: "/cargas/presupuesto-ventas" },
        { name: "Presupuesto de Costos", href: "/cargas/presupuesto-costos" },
        { name: "Bitacora", href: "/cargas/bitacora" },
      ],
    },
    {
      name: "Administracion",
      icon: Settings,
      show: hasRole(["Administrador"]),
      children: [
        { name: "Usuarios", href: "/admin/usuarios" },
        { name: "Cierres Mensuales", href: "/configuracion/cierres" },
      ],
    },
  ];

  return (
    <div className="flex h-screen w-64 flex-col border-r bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center border-b border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-2 font-bold tracking-tight">
          <TrendingUp className="h-6 w-6 text-sidebar-primary" />
          <span>Plataforma Financiera</span>
        </div>
      </div>

      <div className="flex-1 overflow-auto py-4">
        <nav className="grid gap-1 px-2">
          {navigation.filter(item => item.show).map((item, index) => (
            <SidebarSection key={index} item={item} location={location} />
          ))}
        </nav>
      </div>

      <div className="border-t border-sidebar-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-sm font-medium">{user?.nombre}</span>
            <span className="text-xs text-sidebar-foreground/60">{user?.rol}</span>
          </div>
          <button
            onClick={logout}
            className="rounded-md p-2 hover:bg-sidebar-accent text-sidebar-foreground/70 hover:text-sidebar-accent-foreground transition-colors"
            title="Cerrar sesion"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
