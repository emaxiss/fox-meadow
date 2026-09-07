import { create } from "zustand";
import {
  DEFAULT_PARTS,
  isValidOption,
  randomParts,
  sanitizeParts,
  type FoxParts,
  type PartSlot,
} from "../parts/parts";

/** The working draft (what the builder shows). */
export const PARTS_LS_KEY = "create-your-own-fox:parts";
/** The saved collection. */
export const FOXES_LS_KEY = "create-your-own-fox:foxes";
/** Which saved fox the draft was loaded from, if any. */
export const CURRENT_LS_KEY = "create-your-own-fox:current";

export interface SavedFox {
  id: string;
  parts: FoxParts;
  savedAt: number;
  /** Longest run in the runner, in metres. */
  best: number;
}

interface PartsState {
  parts: FoxParts;
  /** Saved foxes, newest first. */
  saved: SavedFox[];
  /** Id of the saved fox the draft came from (highlighted in the gallery); null for a fresh fox. */
  currentId: string | null;
  setPart: (slot: PartSlot, id: string) => void;
  setName: (name: string) => void;
  randomize: () => void;
  /** Persist the draft and add it to the collection as a new fox (never overwrites). */
  save: () => SavedFox;
  /** Persist only the working draft (survives reloads, not in the collection). */
  saveDraft: () => void;
  loadFox: (id: string) => void;
  removeFox: (id: string) => void;
  /** Keep the fox's best run if this score beats it. */
  recordBest: (id: string, score: number) => void;
  /** Start a fresh fox (defaults, not tied to a saved one). */
  newFox: () => void;
  /** Wipe the collection, records and draft: back to the very first fox. */
  resetAll: () => void;
  hydrate: () => void;
}

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage unavailable: ignore
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readSaved(): SavedFox[] {
  try {
    const raw = read(FOXES_LS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((f) => f && typeof f === "object" && typeof f.id === "string")
      .map((f) => ({
        id: f.id as string,
        parts: sanitizeParts(f.parts),
        savedAt: typeof f.savedAt === "number" ? f.savedAt : 0,
        best: typeof f.best === "number" && f.best > 0 ? Math.floor(f.best) : 0,
      }));
  } catch {
    return [];
  }
}

function persist(parts: FoxParts, saved: SavedFox[], currentId: string | null) {
  write(PARTS_LS_KEY, JSON.stringify(parts));
  write(FOXES_LS_KEY, JSON.stringify(saved));
  write(CURRENT_LS_KEY, currentId);
}

export const usePartsStore = create<PartsState>((set, get) => ({
  parts: { ...DEFAULT_PARTS },
  saved: [],
  currentId: null,
  setPart: (slot, id) => {
    if (!isValidOption(slot, id)) return;
    set((s) => ({ parts: { ...s.parts, [slot]: id } }));
  },
  setName: (name) => set((s) => ({ parts: { ...s.parts, name } })),
  randomize: () => set((s) => ({ parts: randomParts(s.parts.name) })),
  save: () => {
    const { parts, saved } = get();
    const entry: SavedFox = { id: newId(), parts: { ...parts }, savedAt: Date.now(), best: 0 };
    const next = [entry, ...saved];
    set({ saved: next, currentId: entry.id });
    persist(parts, next, entry.id);
    return entry;
  },
  saveDraft: () => {
    write(PARTS_LS_KEY, JSON.stringify(get().parts));
  },
  loadFox: (id) => {
    const fox = get().saved.find((f) => f.id === id);
    if (!fox) return;
    set({ parts: { ...fox.parts }, currentId: id });
    write(PARTS_LS_KEY, JSON.stringify(fox.parts));
    write(CURRENT_LS_KEY, id);
  },
  removeFox: (id) => {
    const { saved, currentId, parts } = get();
    const next = saved.filter((f) => f.id !== id);
    const nextCurrent = currentId === id ? null : currentId;
    set({ saved: next, currentId: nextCurrent });
    persist(parts, next, nextCurrent);
  },
  recordBest: (id, score) => {
    const { saved, parts, currentId } = get();
    const fox = saved.find((f) => f.id === id);
    if (!fox || score <= fox.best) return;
    const next = saved.map((f) => (f.id === id ? { ...f, best: Math.floor(score) } : f));
    set({ saved: next });
    persist(parts, next, currentId);
  },
  newFox: () => {
    const parts = { ...DEFAULT_PARTS };
    set({ parts, currentId: null });
    write(PARTS_LS_KEY, JSON.stringify(parts));
    write(CURRENT_LS_KEY, null);
  },
  resetAll: () => {
    const parts = { ...DEFAULT_PARTS };
    set({ parts, saved: [], currentId: null });
    persist(parts, [], null);
  },
  hydrate: () => {
    const saved = readSaved();
    let parts = get().parts;
    try {
      const raw = read(PARTS_LS_KEY);
      if (raw) parts = sanitizeParts(JSON.parse(raw));
    } catch {
      // corrupt draft: keep current parts
    }
    const current = read(CURRENT_LS_KEY);
    const currentId = current && saved.some((f) => f.id === current) ? current : null;
    set({ parts, saved, currentId });
  },
}));
