import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Chips, Field, NSelect, TInput } from "@/components/common";
import { apiPost } from "@/lib/api";
import { MOVEMENT_LABEL, MOVEMENT_TYPES, num, useAction, useJobs, useMaterials } from "@/lib/format";
import type { MovementIn, MovementType } from "@/lib/types";

export function MovementDialog({ open, onOpenChange, materialId, jobId, type = "Entrada" }: {
  open: boolean; onOpenChange: (v: boolean) => void; materialId?: string; jobId?: string; type?: MovementType;
}) {
  const { data: mats } = useMaterials();
  const { data: jobs } = useJobs();
  const [f, setF] = useState<MovementIn>({ material_id: "", type, quantity: 0, job_id: null, note: "" });
  const [qty, setQty] = useState("");
  const act = useAction();
  useEffect(() => { if (open) { setF({ material_id: materialId ?? "", type, quantity: 0, job_id: jobId ?? null, note: "" }); setQty(""); } }, [open, materialId, jobId, type]);
  const mat = mats?.find((m) => m.id === f.material_id);
  const needsJob = ["Alocado", "Consumido", "Devolução"].includes(f.type);

  const save = () => {
    const q = parseFloat(qty.replace(",", "."));
    if (!f.material_id) { toast.error("Selecione o material."); return; }
    if (!q) { toast.error("Informe a quantidade."); return; }
    if (needsJob && !f.job_id) { toast.error("Selecione a obra."); return; }
    act.mutate(() => apiPost("/movements", { ...f, quantity: q, job_id: needsJob ? f.job_id : f.job_id || null }), {
      onSuccess: () => { toast.success(`${MOVEMENT_LABEL[f.type]} registrada`); onOpenChange(false); },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-panel border-line max-h-[92vh] overflow-y-auto" data-testid="movement-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">Movimentar estoque</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <Field label="Material">
            <NSelect testid="movement-material" value={f.material_id} onChange={(v) => setF({ ...f, material_id: v })} placeholder="Selecione"
              options={(mats ?? []).map((m) => ({ value: m.id, label: `${m.name} (${num(m.stock)} ${m.unit})` }))} />
          </Field>
          <Field label="Tipo de movimento">
            <Chips testid="movement-type" value={f.type} onChange={(v) => setF({ ...f, type: v as MovementType })} options={MOVEMENT_TYPES.map((t) => ({ value: t, label: MOVEMENT_LABEL[t] }))} />
          </Field>
          <Field label={f.type === "Ajuste" ? `Quantidade (+ entra / − sai)${mat ? ` em ${mat.unit}` : ""}` : `Quantidade${mat ? ` (${mat.unit})` : ""}`}>
            <TInput data-testid="movement-quantity" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
          </Field>
          {mat && <div className="text-sm text-muted-foreground" data-testid="movement-available">Disponível em estoque: <span className="font-mono text-foreground">{num(mat.stock)} {mat.unit}</span></div>}
          {needsJob && (
            <Field label="Obra">
              <NSelect testid="movement-job" value={f.job_id ?? ""} onChange={(v) => setF({ ...f, job_id: v || null })} placeholder="Selecione a obra"
                options={(jobs ?? []).filter((j) => j.status !== "Cancelado").map((j) => ({ value: j.id, label: j.title }))} />
            </Field>
          )}
          <Field label="Observação"><TInput data-testid="movement-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="movement-submit">Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
