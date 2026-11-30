import { useRef, useState } from "react";
import { Mic, MicOff, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { STATUS_TONE } from "@/lib/format";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 animate-rise">
      <div>
        <h1 data-testid="page-title" className="font-heading text-2xl md:text-3xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-panel p-4 md:p-5", className)} {...rest}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</h2>
      {action}
    </div>
  );
}

export function Kpi({ label, value, hint, icon, tone = "default", testid, onClick }: {
  label: string; value: string; hint?: string; icon?: React.ReactNode; testid: string;
  tone?: "default" | "good" | "bad" | "amber"; onClick?: () => void;
}) {
  const color = { default: "text-foreground", good: "text-[#3FB950]", bad: "text-[#FF7B72]", amber: "text-amber" }[tone];
  return (
    <button type="button" onClick={onClick} data-testid={testid}
      className="text-left rounded-2xl border border-line bg-panel p-4 hover:border-amber/50 transition-[border-color,transform] duration-200 active:scale-[0.98] min-h-[96px]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="text-muted-foreground">{icon}</span>
      </div>
      <div className={cn("font-mono font-bold tracking-tight text-lg md:text-xl mt-2 break-all", color)} data-testid={`${testid}-value`}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </button>
  );
}

export function Pill({ s, className, testid }: { s: string; className?: string; testid?: string }) {
  return (
    <span data-testid={testid} className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
      STATUS_TONE[s] ?? "bg-subtle text-foreground border-line", className)}>{s}</span>
  );
}

export function Stars({ value, onChange, size = 18, testid }: { value: number; onChange?: (v: number) => void; size?: number; testid: string }) {
  return (
    <div className="flex items-center gap-0.5" data-testid={testid} aria-label={`${value} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} data-testid={`${testid}-star-${n}`}
          onClick={(e) => { e.stopPropagation(); onChange?.(n); }}
          className={cn("p-0.5 transition-transform duration-150", onChange && "hover:scale-125 active:scale-90 cursor-pointer")}>
          <Star style={{ width: size, height: size }} className={n <= value ? "fill-amber text-amber" : "text-[#484F58]"} />
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5 min-w-0", className)}>
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const inputBase = "h-12 w-full rounded-xl border border-line bg-background px-3 text-base text-foreground outline-none focus:border-amber transition-[border-color] duration-150";
export function NSelect({ value, onChange, options, testid, placeholder, className }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; testid: string; placeholder?: string; className?: string;
}) {
  return (
    <select data-testid={testid} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputBase, "appearance-auto", className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function TInput({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputBase, className)} {...p} />;
}
export function TArea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputBase, "h-auto min-h-[84px] py-2.5", className)} {...p} />;
}

export function Chips({ options, value, onChange, testid, allowEmpty }: {
  options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; testid: string; allowEmpty?: boolean;
}) {
  return (
    <div className="flex w-full max-w-full min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" data-testid={testid}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" data-testid={`${testid}-${o.value || "todos"}`.toLowerCase().replace(/\s+/g, "-")}
            onClick={() => onChange(active && allowEmpty ? "" : o.value)}
            className={cn("shrink-0 min-h-[40px] rounded-full border px-4 text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-95",
              active ? "bg-amber text-black border-amber" : "bg-subtle text-foreground border-line hover:border-amber/60")}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
export const opts = (xs: readonly string[], all?: string) => [...(all !== undefined ? [{ value: "", label: all }] : []), ...xs.map((x) => ({ value: x, label: x }))];

export function Toggle({ checked, onChange, testid, label }: { checked: boolean; onChange: (v: boolean) => void; testid: string; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} data-testid={testid} onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-3 min-h-[44px]">
      <span className={cn("relative h-7 w-12 rounded-full transition-colors duration-200", checked ? "bg-emerald-ind" : "bg-[#484F58]")}>
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200", checked ? "translate-x-6" : "translate-x-1")} />
      </span>
      {label && <span className="text-sm font-semibold">{label}</span>}
    </button>
  );
}

export function SearchBox({ value, onChange, placeholder = "Buscar...", testid }: { value: string; onChange: (v: string) => void; placeholder?: string; testid: string }) {
  return (
    <div className="relative flex-1 min-w-[200px]">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
      <TInput data-testid={testid} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  );
}

export function Empty({ text, testid }: { text: string; testid?: string }) {
  return <div data-testid={testid} className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted-foreground">{text}</div>;
}

interface SR { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void }
/** Ditado por voz (Web Speech API, pt-BR) — sem custo, usa o reconhecimento do navegador. */
export function VoiceButton({ onText, testid }: { onText: (t: string) => void; testid: string }) {
  const [on, setOn] = useState(false);
  const ref = useRef<SR | null>(null);
  const start = () => {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { toast.info("Use o microfone do teclado do celular para ditar."); return; }
    if (on) { ref.current?.stop(); return; }
    const r = new Ctor();
    r.lang = "pt-BR"; r.interimResults = false;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    ref.current = r; r.start(); setOn(true);
  };
  return (
    <button type="button" onClick={start} data-testid={testid} aria-label="Ditar por voz"
      className={cn("shrink-0 h-12 w-12 grid place-items-center rounded-xl border transition-colors duration-150",
        on ? "bg-[#3C1014] border-[#F85149] text-[#FFA198] animate-pulse" : "bg-subtle border-line text-muted-foreground hover:text-amber")}>
      {on ? <MicOff className="size-5" /> : <Mic className="size-5" />}
    </button>
  );
}

export function Progress({ value, tone }: { value: number; tone?: "good" | "bad" | "amber" }) {
  const c = tone === "bad" ? "bg-[#F85149]" : tone === "good" ? "bg-emerald-ind" : "bg-amber";
  return (
    <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
      <div className={cn("h-full rounded-full transition-[width] duration-500", c)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
