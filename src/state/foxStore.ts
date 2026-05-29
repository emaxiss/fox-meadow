import { create } from "zustand";
import {
  DEFAULT_CONFIG,
  SLOTS,
  VARIANTS,
  type FoxConfig,
  type SlotId,
} from "../parts/parts";

export const LS_KEY = "create-your-own-fox:config";

function isValidVariant(slot: SlotId, id: string | null): boolean {
  if (id === null) return true;
  return VARIANTS[slot].some((v) => v.id === id);
}

function sanitize(raw: unknown): FoxConfig {
  const c = { ...DEFAULT_CONFIG };
  if (typeof raw !== "object" || raw === null) return c;
  const r = raw as Record<string, unknown>;
  for (const slot of SLOTS) {
    const val = r[slot.id];
    if (slot.kind === "toggle") {
      if (typeof val === "boolean") (c as Record<string, unknown>)[slot.id] = val;
    } else if (slot.kind === "optional") {
      if (val === null || (typeof val === "string" && isValidVariant(slot.id, val))) {
        (c as Record<string, unknown>)[slot.id] = val;
      }
    } else {
      if (typeof val === "string" && isValidVariant(slot.id, val)) {
        (c as Record<string, unknown>)[slot.id] = val;
      }
    }
  }
  if (typeof r.name === "string") c.name = r.name;
  return c;
}

interface FoxState {
  config: FoxConfig;
  setVariant: (slot: SlotId, id: string) => void;
  setAccessory: (slot: SlotId, id: string | null) => void;
  toggleBlush: () => void;
  setName: (name: string) => void;
  randomize: () => void;
  save: () => void;
  hydrate: () => void;
}

export const useFoxStore = create<FoxState>((set, get) => ({
  config: { ...DEFAULT_CONFIG },
  setVariant: (slot, id) =>
    set((s) => ({ config: { ...s.config, [slot]: id } })),
  setAccessory: (slot, id) =>
    set((s) => ({ config: { ...s.config, [slot]: id } })),
  toggleBlush: () =>
    set((s) => ({ config: { ...s.config, blush: !s.config.blush } })),
  setName: (name) => set((s) => ({ config: { ...s.config, name } })),
  randomize: () =>
    set((s) => {
      const next = { ...s.config };
      for (const slot of SLOTS) {
        const opts = VARIANTS[slot.id];
        if (slot.kind === "toggle") {
          (next as Record<string, unknown>)[slot.id] = Math.random() < 0.5;
        } else if (slot.kind === "optional") {
          const pick = Math.random() < 0.4 ? null : opts[Math.floor(Math.random() * opts.length)].id;
          (next as Record<string, unknown>)[slot.id] = pick;
        } else {
          (next as Record<string, unknown>)[slot.id] =
            opts[Math.floor(Math.random() * opts.length)].id;
        }
      }
      return { config: next };
    }),
  save: () => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(get().config));
    } catch {
      // storage unavailable — ignore
    }
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      set({ config: sanitize(JSON.parse(raw)) });
    } catch {
      // corrupt data — keep current config
    }
  },
}));
