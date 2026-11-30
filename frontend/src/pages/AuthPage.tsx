import { HardHat, Zap } from "lucide-react";

const HERO = "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?crop=entropy&cs=srgb&fm=jpg&q=80&w=1400";

export default function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex relative flex-col justify-between p-10 overflow-hidden" data-testid="auth-hero">
        <img src={HERO} alt="Eletricista em obra" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(13,17,23,0.88)_0%,rgba(13,17,23,0.96)_100%)]" />
        <div className="relative flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-amber grid place-items-center"><Zap className="size-5 text-black" /></div>
          <span className="font-heading text-xl font-bold">GestorPRO</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="font-heading text-4xl font-bold tracking-tight leading-tight">Obras civis e elétricas sob controle — do canteiro ao caixa.</h1>
          <p className="mt-4 text-[#C9D1D9]">Orçamentos, agenda de equipes, fotos de obra, estoque, gastos de campo e finanças em um só lugar.</p>
          <div className="mt-8 flex gap-6 text-sm text-[#C9D1D9]">
            <div className="flex items-center gap-2"><HardHat className="size-4 text-amber" /> Feito para equipes em campo</div>
          </div>
        </div>
        <div className="relative text-xs text-[#8B949E]">© GestorPRO</div>
      </div>
      <div className="flex flex-col items-center justify-center gap-6 p-4 blueprint-bg">
        <div className="lg:hidden flex items-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-amber grid place-items-center"><Zap className="size-5 text-black" /></div>
          <span className="font-heading text-xl font-bold">GestorPRO</span>
        </div>
        {children}
      </div>
    </div>
  );
}
