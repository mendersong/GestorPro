import { useEffect, useRef, useState } from "react";
import { Camera, Check, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Chips, Field, TInput, VoiceButton } from "@/components/common";
import { setActiveJob } from "@/components/quick/QuickContext";
import { JobPicker, defaultJob, useActiveJobs } from "@/components/quick/QuickExpenseSheet";
import { PHOTO_STAGES, STAGE_LABEL, errMsg, nowLocal, useJobs } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { postOrQueue } from "@/lib/offline";
import { queryClient } from "@/lib/queryClient";
import type { PhotoStage } from "@/lib/types";

export function QuickPhotoSheet({ open, onOpenChange, jobId }: { open: boolean; onOpenChange: (v: boolean) => void; jobId?: string }) {
  const active = useActiveJobs();
  const { data: all } = useJobs();
  const jobs = jobId && !active.some((j) => j.id === jobId) ? [...(all ?? []).filter((j) => j.id === jobId), ...active] : active;
  const [job, setJob] = useState("");
  const [stage, setStage] = useState<PhotoStage>("Durante");
  const [caption, setCaption] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setJob(defaultJob(jobs, jobId)); setImages([]); setCaption(""); } }, [open, jobId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && !job && jobs.length) setJob(defaultJob(jobs, jobId)); }, [jobs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (files: FileList | null) => {
    if (!files) return;
    const out: string[] = [];
    for (const f of Array.from(files)) {
      try { out.push(await compressImage(f)); } catch { toast.error("Imagem inválida"); }
    }
    setImages((p) => [...p, ...out]);
  };

  const save = async () => {
    if (!job) { toast.error("Selecione a obra."); return; }
    if (!images.length) { toast.error("Tire ou escolha ao menos uma foto."); return; }
    setBusy(true);
    try {
      let queued = 0;
      for (const image of images) {
        const r = await postOrQueue("/photos", { job_id: job, stage, caption, image, taken_at: nowLocal() + ":00" }, `Foto ${stage}`);
        if (r === "queued") queued++;
      }
      setActiveJob(job);
      toast.success(queued ? `${queued} foto(s) aguardando conexão.` : `${images.length} foto(s) enviada(s)!`);
      queryClient.invalidateQueries();
      onOpenChange(false);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl border-line bg-panel p-0 md:max-w-xl md:mx-auto" data-testid="quick-photo-sheet">
        <SheetHeader className="px-5 pt-5 pb-0"><SheetTitle className="font-heading text-xl">Foto da Obra</SheetTitle></SheetHeader>
        <div className="flex flex-col gap-4 p-5 pb-8">
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" data-testid="quick-photo-camera-input" onChange={(e) => pick(e.target.files)} />
          <input ref={galRef} type="file" accept="image/*" multiple className="hidden" data-testid="quick-photo-gallery-input" onChange={(e) => pick(e.target.files)} />
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => camRef.current?.click()} data-testid="quick-photo-camera-btn"
              className="h-24 rounded-2xl bg-amber text-black font-bold flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform duration-100">
              <Camera className="size-7" /> Câmera
            </button>
            <button type="button" onClick={() => galRef.current?.click()} data-testid="quick-photo-gallery-btn"
              className="h-24 rounded-2xl border border-line bg-subtle font-semibold flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform duration-100">
              <ImagePlus className="size-7" /> Galeria
            </button>
          </div>
          {images.length > 0 && (
            <div className="flex gap-2 overflow-x-auto" data-testid="quick-photo-previews">
              {images.map((src, i) => (
                <button key={i} type="button" onClick={() => setImages(images.filter((_, k) => k !== i))} className="relative shrink-0" title="Toque para remover">
                  <img src={src} alt="" className="h-20 w-20 rounded-xl object-cover" />
                </button>
              ))}
            </div>
          )}
          <Field label="Etapa">
            <Chips testid="quick-photo-stage" value={stage} onChange={(v) => setStage(v as PhotoStage)} options={PHOTO_STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] }))} />
          </Field>
          <Field label="Obra"><JobPicker testid="quick-photo-job" jobs={jobs} value={job} onChange={setJob} /></Field>
          <Field label="Legenda rápida">
            <div className="flex gap-2">
              <TInput data-testid="quick-photo-caption" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Ex.: passagem de cabos no 2º pavimento" />
              <VoiceButton testid="quick-photo-voice" onText={(t) => setCaption((p) => (p + " " + t).trim())} />
            </div>
          </Field>
          <button type="button" onClick={save} disabled={busy} data-testid="quick-photo-submit-btn"
            className="h-14 rounded-2xl bg-amber text-black font-bold text-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100 disabled:opacity-60">
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />} Enviar {images.length > 1 ? `${images.length} fotos` : "foto"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
