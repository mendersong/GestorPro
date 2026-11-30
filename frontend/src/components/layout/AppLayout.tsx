import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { UserButton } from "@clerk/react";
import {
  ArrowDownLeft, ArrowUpRight, Camera, CloudOff, FileText, HardHat, LayoutDashboard, Menu, Package, Plus, Receipt, RefreshCw, Users, Wallet, Zap,
} from "lucide-react";
import { QuickContext } from "@/components/quick/QuickContext";
import { QuickExpenseSheet } from "@/components/quick/QuickExpenseSheet";
import { QuickPhotoSheet } from "@/components/quick/QuickPhotoSheet";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { flushQueue, useQueueCount } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { useSyncExternalStore } from "react";

export const NAV = [
  { to: "/", label: "Painel Inicial", short: "Início", icon: LayoutDashboard, id: "dashboard" },
  { to: "/obras", label: "Obras e Serviços", short: "Obras", icon: HardHat, id: "obras" },
  { to: "/orcamentos", label: "Orçamentos", short: "Orçamentos", icon: FileText, id: "orcamentos" },
  { to: "/estoque", label: "Estoque", short: "Estoque", icon: Package, id: "estoque" },
  { to: "/gastos", label: "Gastos Adicionais", short: "Gastos", icon: Receipt, id: "gastos" },
  { to: "/pagar", label: "Contas a Pagar", short: "Pagar", icon: ArrowUpRight, id: "pagar" },
  { to: "/receber", label: "Contas a Receber", short: "Receber", icon: ArrowDownLeft, id: "receber" },
  { to: "/financas", label: "Finanças & Dízimo", short: "Finanças", icon: Wallet, id: "financas" },
  { to: "/clientes", label: "Clientes", short: "Clientes", icon: Users, id: "clientes" },
];

function useOnline() {
  return useSyncExternalStore((cb) => { window.addEventListener("online", cb); window.addEventListener("offline", cb); return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); }; }, () => navigator.onLine);
}

function SyncPill() {
  const online = useOnline();
  const pending = useQueueCount();
  const label = !online ? (pending ? `Offline · ${pending} aguardando` : "Offline — salvando no aparelho") : pending ? `${pending} item(ns) aguardando envio` : "Sincronizado";
  return (
    <button type="button" onClick={() => void flushQueue()} data-testid="sync-status-pill"
      className="flex items-center gap-2 rounded-full border border-line bg-subtle px-3 py-1.5 text-xs font-semibold">
      {!online ? <CloudOff className="size-3.5 text-[#F85149]" /> : pending ? <RefreshCw className="size-3.5 text-amber animate-spin" /> : <span className="h-2 w-2 rounded-full bg-[#3FB950]" />}
      {label}
    </button>
  );
}

export default function AppLayout() {
  const [expense, setExpense] = useState<{ open: boolean; job?: string }>({ open: false });
  const [photo, setPhoto] = useState<{ open: boolean; job?: string }>({ open: false });
  const [fabMenu, setFabMenu] = useState(false);
  const { pathname } = useLocation();
  const ctx = { openExpense: (job?: string) => setExpense({ open: true, job }), openPhoto: (job?: string) => setPhoto({ open: true, job }) };
  const hidePrintable = pathname.includes("/imprimir");

  return (
    <QuickContext.Provider value={ctx}>
      <div className="min-h-screen">
        {/* Sidebar desktop */}
        <aside className="fixed left-0 top-0 bottom-0 w-64 bg-panel border-r border-line p-5 hidden md:flex flex-col justify-between z-30" data-testid="desktop-sidebar">
          <div>
            <div className="flex items-center gap-2 mb-8">
              <div className="h-10 w-10 rounded-xl bg-amber grid place-items-center"><Zap className="size-5 text-black" /></div>
              <div><div className="font-heading font-bold leading-tight">GestorPRO</div><div className="text-xs text-muted-foreground">Gestor de Obras</div></div>
            </div>
            <nav className="flex flex-col gap-1">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === "/"} data-testid={`sidebar-nav-${n.id}`}
                  className={({ isActive }) => cn("flex items-center gap-3 rounded-xl px-3 h-11 text-sm font-semibold transition-colors duration-150",
                    isActive ? "bg-amber/15 text-amber" : "text-muted-foreground hover:text-foreground hover:bg-subtle")}>
                  <n.icon className="size-4" />{n.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex flex-col gap-3">
            <SyncPill />
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><UserButton /> Minha conta</div>
          </div>
        </aside>

        {/* Topo mobile */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-[#0D1117]/90 backdrop-blur-xl px-4 h-14" data-testid="mobile-topbar">
          <div className="flex items-center gap-2"><div className="h-8 w-8 rounded-lg bg-amber grid place-items-center"><Zap className="size-4 text-black" /></div><span className="font-heading font-bold">GestorPRO</span></div>
          <div className="flex items-center gap-2"><SyncPill /><UserButton /></div>
        </header>

        <main className="md:pl-64 pb-28 md:pb-10 overflow-x-clip">
          <div className="mx-auto max-w-7xl px-4 md:px-8 py-5 md:py-8 min-w-0"><Outlet /></div>
        </main>

        {/* Ações rápidas desktop */}
        {!hidePrintable && (
          <div className="hidden md:flex fixed bottom-8 right-8 z-40 flex-col items-end gap-2">
            <button type="button" onClick={() => ctx.openPhoto()} data-testid="fab-quick-photo"
              className="rounded-full border border-line bg-panel px-5 py-3 font-bold shadow-xl flex items-center gap-2 hover:border-amber active:scale-95 transition-[transform,border-color] duration-150">
              <Camera className="size-4" /> + Foto da Obra
            </button>
            <button type="button" onClick={() => ctx.openExpense()} data-testid="fab-quick-expense"
              className="rounded-full bg-amber hover:bg-[#FFAF38] text-black font-bold shadow-xl px-5 py-3.5 flex items-center gap-2 active:scale-95 transition-transform duration-100">
              <Plus className="size-5" /> Gasto Rápido
            </button>
          </div>
        )}

        {/* Barra inferior mobile */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl bg-[#161B22]/90 border-t border-line pb-[env(safe-area-inset-bottom)]" data-testid="mobile-bottom-nav">
          <div className="grid grid-cols-5 items-end h-16">
            {[NAV[0], NAV[1]].map((n) => <BottomItem key={n.to} to={n.to} label={n.short} icon={n.icon} id={n.id} />)}
            <div className="flex justify-center">
              <button type="button" onClick={() => setFabMenu(true)} data-testid="mobile-fab-quick-action" aria-label="Ação rápida"
                className="-mt-8 h-16 w-16 rounded-full bg-amber text-black grid place-items-center shadow-2xl animate-pulse-ring active:scale-90 transition-transform duration-100">
                <Plus className="size-8" />
              </button>
            </div>
            <BottomItem to="/orcamentos" label="Orçamentos" icon={FileText} id="orcamentos" />
            <BottomItem to="/menu" label="Mais" icon={Menu} id="mais" />
          </div>
        </nav>

        <Sheet open={fabMenu} onOpenChange={setFabMenu}>
          <SheetContent side="bottom" className="rounded-t-3xl border-line bg-panel" data-testid="quick-action-menu">
            <SheetHeader><SheetTitle className="font-heading">Ação rápida</SheetTitle></SheetHeader>
            <div className="grid grid-cols-2 gap-3 px-4 pb-8">
              <button type="button" data-testid="quick-action-expense" onClick={() => { setFabMenu(false); ctx.openExpense(); }}
                className="h-28 rounded-2xl bg-amber text-black font-bold flex flex-col items-center justify-center gap-2 active:scale-95 transition-transform duration-100">
                <Receipt className="size-8" /> + Gasto Rápido
              </button>
              <button type="button" data-testid="quick-action-photo" onClick={() => { setFabMenu(false); ctx.openPhoto(); }}
                className="h-28 rounded-2xl border border-line bg-subtle font-bold flex flex-col items-center justify-center gap-2 active:scale-95 transition-transform duration-100">
                <Camera className="size-8" /> + Foto da Obra
              </button>
            </div>
          </SheetContent>
        </Sheet>

        <QuickExpenseSheet open={expense.open} jobId={expense.job} onOpenChange={(v) => setExpense((p) => ({ ...p, open: v }))} />
        <QuickPhotoSheet open={photo.open} jobId={photo.job} onOpenChange={(v) => setPhoto((p) => ({ ...p, open: v }))} />
      </div>
    </QuickContext.Provider>
  );
}

function BottomItem({ to, label, icon: Icon, id }: { to: string; label: string; icon: typeof Menu; id: string }) {
  return (
    <NavLink to={to} end={to === "/"} data-testid={`bottom-nav-${id}`}
      className={({ isActive }) => cn("flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-semibold transition-colors duration-150", isActive ? "text-amber" : "text-muted-foreground")}>
      <Icon className="size-5" />{label}
    </NavLink>
  );
}
