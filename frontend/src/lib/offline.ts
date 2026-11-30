import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";

// Fila offline: registros de campo (gasto rápido, foto) ficam no aparelho quando não há
// conexão e são enviados automaticamente quando a rede volta.
interface QueueItem { id: string; path: string; body: unknown; label: string }
const KEY = "gp-offline-queue";
const listeners = new Set<() => void>();
let syncing = false;

function read(): QueueItem[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]") as QueueItem[]; } catch { return []; }
}
function write(items: QueueItem[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { toast.error("Memória do aparelho cheia — item não salvo."); }
  cache = items.length;
  listeners.forEach((l) => l());
}
let cache = typeof localStorage !== "undefined" ? read().length : 0;

export function useQueueCount() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => cache);
}
export const isSyncing = () => syncing;

/** POST com fallback para fila local quando offline. Retorna "sent" ou "queued". */
export async function postOrQueue(path: string, body: unknown, label: string): Promise<"sent" | "queued"> {
  if (navigator.onLine) {
    try {
      await apiPost(path, body);
      return "sent";
    } catch (e) {
      if (!(e instanceof TypeError)) throw e; // erro do servidor: propaga
    }
  }
  write([...read(), { id: crypto.randomUUID(), path, body, label }]);
  return "queued";
}

export async function flushQueue() {
  const items = read();
  if (syncing || !items.length || !navigator.onLine) return;
  syncing = true;
  let sent = 0;
  for (const it of items) {
    try {
      await apiPost(it.path, it.body);
      sent++;
      write(read().filter((x) => x.id !== it.id));
    } catch (e) {
      if (e instanceof TypeError) break; // ainda offline
      write(read().filter((x) => x.id !== it.id)); // rejeitado pelo servidor: descarta
      toast.error(`Não foi possível sincronizar: ${it.label}`);
    }
  }
  syncing = false;
  if (sent) {
    toast.success(`${sent} registro(s) sincronizado(s)`);
    queryClient.invalidateQueries();
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => void flushQueue());
  setInterval(() => void flushQueue(), 30000);
}
