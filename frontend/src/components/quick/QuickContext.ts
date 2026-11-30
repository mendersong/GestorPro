import { createContext, useContext } from "react";

export interface QuickCtx { openExpense: (jobId?: string) => void; openPhoto: (jobId?: string) => void }
export const QuickContext = createContext<QuickCtx>({ openExpense: () => {}, openPhoto: () => {} });
export const useQuick = () => useContext(QuickContext);

const ACTIVE_KEY = "ec-active-job";
export const getActiveJob = () => localStorage.getItem(ACTIVE_KEY) ?? "";
export const setActiveJob = (id: string) => localStorage.setItem(ACTIVE_KEY, id);
