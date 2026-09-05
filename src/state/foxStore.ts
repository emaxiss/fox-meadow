import { create } from "zustand";
import {
  DEFAULT_CONFIG,
  FOXES,
  FURS,
  SCENES,
  findFox,
  findFur,
  findScene,
  type FoxConfig,
} from "../foxes/foxes";

export const LS_KEY = "create-your-own-fox:config";

function sanitize(raw: unknown): FoxConfig {
  const c: FoxConfig = { ...DEFAULT_CONFIG };
  if (typeof raw !== "object" || raw === null) return c;
  const r = raw as Record<string, unknown>;
  if (typeof r.foxId === "string" && findFox(r.foxId)) c.foxId = r.foxId;
  if (typeof r.furId === "string" && findFur(r.furId)) c.furId = r.furId;
  if (typeof r.sceneId === "string" && findScene(r.sceneId)) c.sceneId = r.sceneId;
  if (typeof r.name === "string") c.name = r.name;
  return c;
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

interface FoxState {
  config: FoxConfig;
  selectFox: (foxId: string) => void;
  selectFur: (furId: string) => void;
  selectScene: (sceneId: string) => void;
  setName: (name: string) => void;
  randomize: () => void;
  save: () => void;
  hydrate: () => void;
}

export const useFoxStore = create<FoxState>((set, get) => ({
  config: { ...DEFAULT_CONFIG },
  selectFox: (foxId) => {
    if (!findFox(foxId)) return;
    set((s) => ({ config: { ...s.config, foxId } }));
  },
  selectFur: (furId) => {
    if (!findFur(furId)) return;
    set((s) => ({ config: { ...s.config, furId } }));
  },
  selectScene: (sceneId) => {
    if (!findScene(sceneId)) return;
    set((s) => ({ config: { ...s.config, sceneId } }));
  },
  setName: (name) => set((s) => ({ config: { ...s.config, name } })),
  randomize: () =>
    set((s) => ({
      config: {
        ...s.config,
        foxId: pick(FOXES).id,
        furId: pick(FURS).id,
        sceneId: pick(SCENES).id,
      },
    })),
  save: () => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(get().config));
    } catch {
      // storage unavailable: ignore
    }
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      set({ config: sanitize(JSON.parse(raw)) });
    } catch {
      // corrupt data: keep current config
    }
  },
}));
