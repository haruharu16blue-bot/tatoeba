"use client";

// 学習の記録をブラウザに保存する。
// 記録は「出来事」の列（LearnEvent[]）。数える・予測するのは lib/engine が毎回ここから計算する。
// 後でデータベースに移すときは、この中身だけ差し替えればよい。

import { useCallback, useSyncExternalStore } from "react";
import { z } from "zod";
import { TEST_KINDS } from "@/lib/testInfo";
import type { LearnEvent, MistakeRecord, NewLearnEvent } from "@/lib/types";

const KEY = "tatoeba.events.v2";
const OLD_KEY = "tatoeba.records.v1";
const SETTINGS_KEY = "tatoeba.settings.v1";
// 端末の容量を食いつぶさないよう、古いものから捨てる
const MAX_EVENTS = 5000;

export type Settings = {
  // 答案のチェックマークの意味。先生によって違うので、最初に本人に聞く
  checkMeans: "correct" | "wrong" | null;
  // 答案の写真をAIに送ることへの同意（最初に1回だけ聞く）
  photoConsent: boolean;
};

const EventSchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.string(),
    at: z.number(),
    kind: z.literal("answer"),
    unitId: z.string(),
    source: z.enum(["診断", "演習", "撮影"]),
    stepId: z.string().nullable(),
    tested: z.array(z.string()),
    problem: z.string().max(300).optional(),
    picked: z.string().max(300).optional(),
    correct: z.string().max(300).optional(),
    test: z
      .object({
        kind: z.enum(TEST_KINDS),
        name: z.string().max(40),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        score: z.number().min(0).max(1000).optional(),
      })
      .optional(),
  }),
  z.object({
    id: z.string(),
    at: z.number(),
    kind: z.literal("explain"),
    unitId: z.string(),
    stepId: z.string(),
    status: z.enum(["said", "vague", "missing"]),
  }),
  z.object({
    id: z.string(),
    at: z.number(),
    kind: z.literal("term"),
    unitId: z.string(),
    term: z.string(),
  }),
]);

const ExportSchema = z.object({
  app: z.literal("tatoeba"),
  version: z.literal(2),
  exportedAt: z.number(),
  events: z.array(EventSchema),
  settings: z.object({ checkMeans: z.enum(["correct", "wrong"]).nullable(), photoConsent: z.boolean().default(false) }),
});

function readRaw(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 保存できない環境（容量切れ・プライベートモード）では記録を諦める
  }
}

// v1（間違いだけの記録）を、出来事の形に移す
export function migrateV1(records: MistakeRecord[]): LearnEvent[] {
  return records.map((r) =>
    r.source === "対話"
      ? { id: r.id, at: r.at, kind: "explain", unitId: r.unitId, stepId: r.stepId, status: "missing" }
      : { id: r.id, at: r.at, kind: "answer", unitId: r.unitId, source: r.source, stepId: r.stepId, tested: [r.stepId] },
  );
}

function loadEvents(): LearnEvent[] {
  const parsed = z.array(EventSchema).safeParse(readRaw(KEY));
  if (parsed.success) return parsed.data;
  const old = readRaw(OLD_KEY);
  if (Array.isArray(old)) {
    const events = migrateV1(old as MistakeRecord[]);
    write(KEY, events);
    return events;
  }
  return [];
}

function loadSettings(): Settings {
  const parsed = ExportSchema.shape.settings.safeParse(readRaw(SETTINGS_KEY));
  return parsed.success ? parsed.data : { checkMeans: null, photoConsent: false };
}

// localStorage を、画面から購読できる小さな入れ物にする
function createStore<T>(key: string, load: () => T, fallback: T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => (cache ??= load()),
    getServer: () => fallback,
    set: (next: T) => {
      cache = next;
      write(key, next);
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

const EMPTY: LearnEvent[] = [];
const DEFAULT_SETTINGS: Settings = { checkMeans: null, photoConsent: false };
const eventStore = createStore<LearnEvent[]>(KEY, loadEvents, EMPTY);
const settingsStore = createStore<Settings>(SETTINGS_KEY, loadSettings, DEFAULT_SETTINGS);
const noop = () => () => {};

export function useEvents() {
  const events = useSyncExternalStore(eventStore.subscribe, eventStore.get, eventStore.getServer);
  const loaded = useSyncExternalStore(noop, () => true, () => false);

  const add = useCallback((e: NewLearnEvent | NewLearnEvent[]) => {
    const now = Date.now();
    const added = (Array.isArray(e) ? e : [e]).map((x) => ({ ...x, id: crypto.randomUUID(), at: now }) as LearnEvent);
    eventStore.set([...eventStore.get(), ...added].slice(-MAX_EVENTS));
  }, []);

  const clear = useCallback(() => eventStore.set([]), []);

  return { events, loaded, add, clear };
}

// ── クラウドとの同期用（lib/cloud.ts から使う）
export const EventsSchema = z.array(EventSchema);
export const getEvents = () => eventStore.get();
export const subscribeEvents = (l: () => void) => eventStore.subscribe(l);

// ほかの端末の記録を、id で重ねて合わせる（同じ id は1つに。古い順に並べ、多すぎたら古いものから捨てる）
export function mergeEvents(incoming: LearnEvent[]): void {
  const byId = new Map(eventStore.get().map((e) => [e.id, e]));
  let added = 0;
  for (const e of incoming) {
    if (!byId.has(e.id)) {
      byId.set(e.id, e);
      added++;
    }
  }
  if (added === 0) return;
  eventStore.set([...byId.values()].sort((x, y) => x.at - y.at).slice(-MAX_EVENTS));
}

export function useSettings() {
  const settings = useSyncExternalStore(settingsStore.subscribe, settingsStore.get, settingsStore.getServer);
  const update = useCallback((patch: Partial<Settings>) => settingsStore.set({ ...settingsStore.get(), ...patch }), []);
  return { settings, update };
}

// 記録の書き出し・読み込み（ログインしていない人が端末を移るときは、これで運ぶ）
export function exportData(): string {
  return JSON.stringify(
    { app: "tatoeba", version: 2, exportedAt: Date.now(), events: eventStore.get(), settings: settingsStore.get() },
    null,
    1,
  );
}

// 読み込んだ記録は、今の記録と id で重ねて合わせる。戻り値は増えた件数
export function importData(json: string): number {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("ファイルの形式が正しくありません");
  }
  const parsed = ExportSchema.safeParse(raw);
  if (!parsed.success) throw new Error("タトエバの記録ファイルではありません");
  const cur = eventStore.get();
  const ids = new Set(cur.map((e) => e.id));
  const fresh = parsed.data.events.filter((e) => !ids.has(e.id));
  eventStore.set([...cur, ...fresh].sort((a, b) => a.at - b.at).slice(-MAX_EVENTS));
  if (!settingsStore.get().checkMeans && parsed.data.settings.checkMeans) settingsStore.set(parsed.data.settings);
  return fresh.length;
}
