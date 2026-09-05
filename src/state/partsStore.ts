import { create } from "zustand";
import {
  DEFAULT_PARTS,
  isValidOption,
  randomParts,
  sanitizeParts,
  type FoxParts,
  type PartSlot,
} from "../parts/parts";

export const PARTS_LS_KEY = "create-your-own-fox:parts";

interface PartsState {
  parts: FoxParts;
  setPart: (slot: PartSlot, id: string) => void;
  setName: (name: string) => void;
  randomize: () => void;
  save: () => void;
  hydrate: () => void;
}

export const usePartsStore = create<PartsState>((set, get) => ({
  parts: { ...DEFAULT_PARTS },
  setPart: (slot, id) => {
    if (!isValidOption(slot, id)) return;
    set((s) => ({ parts: { ...s.parts, [slot]: id } }));
  },
  setName: (name) => set((s) => ({ parts: { ...s.parts, name } })),
  randomize: () => set((s) => ({ parts: randomParts(s.parts.name) })),
  save: () => {
    try {
      localStorage.setItem(PARTS_LS_KEY, JSON.stringify(get().parts));
    } catch {
      // storage unavailable: ignore
    }
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(PARTS_LS_KEY);
      if (!raw) return;
      set({ parts: sanitizeParts(JSON.parse(raw)) });
    } catch {
      // corrupt data: keep current parts
    }
  },
}));
