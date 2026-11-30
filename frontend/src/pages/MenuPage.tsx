import { Link } from "react-router-dom";
import { UserButton } from "@clerk/react";
import { PageHeader } from "@/components/common";
import { NAV } from "@/components/layout/AppLayout";

export default function MenuPage() {
  return (
    <div>
      <PageHeader title="Módulos" subtitle="Acesse todas as áreas do sistema" />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} data-testid={`menu-link-${n.id}`}
            className="rounded-2xl border border-line bg-panel p-4 min-h-[104px] flex flex-col justify-between hover:border-amber/50 active:scale-95 transition-[transform,border-color] duration-150">
            <n.icon className="size-6 text-amber" />
            <span className="font-semibold">{n.label}</span>
          </Link>
        ))}
      </div>
      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-panel p-4"><UserButton /><span className="text-sm">Minha conta e sair</span></div>
    </div>
  );
}
