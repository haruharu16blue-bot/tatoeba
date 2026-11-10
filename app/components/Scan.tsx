"use client";

// 答案を記録する：写真から ×・✓ の付いた問題を読み取り、本人が確かめてから記録する。
// 写真は、最初に1回だけ同意をとり、問題の部分だけを切り取ってから送る。
// 読み取りが使えないときは、手で選んで記録できる。

import { Camera } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ai } from "@/lib/api";
import { UNITS, unitById } from "@/lib/catalog";
import type { ScanResponse } from "@/lib/contracts";
import type { Settings } from "@/lib/store";
import { pastTestNames, testTitle } from "@/lib/testInfo";
import type { LearnEvent, NewLearnEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { cropToJpeg, Cropper } from "./Cropper";
import { draftToTest, emptyTestDraft, type TestDraft, TestForm } from "./TestForm";
import { Button, Card, Note, SectionTitle, Typing } from "./ui";
import { MathText } from "./MathText";

type Item = ScanResponse["items"][number] & { keep: boolean };

const MARK: Record<Item["mark"], string> = { circle: "○", cross: "×", check: "✓", none: "－" };

const readyUnits = UNITS.filter((u) => u.ready);
const selectClass = "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] disabled:bg-muted disabled:text-muted-foreground";

function StepPicker(props: {
  unitId: string | null;
  stepId: string | null;
  onChange: (unitId: string | null, stepId: string | null) => void;
}) {
  const unit = props.unitId ? unitById(props.unitId) : undefined;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <select value={props.unitId ?? ""} onChange={(e) => props.onChange(e.target.value || null, null)} className={selectClass}>
        <option value="">単元</option>
        {readyUnits.map((u) => (
          <option key={u.id} value={u.id}>
            {u.title}
          </option>
        ))}
      </select>
      <select
        value={props.stepId ?? ""}
        disabled={!unit}
        onChange={(e) => props.onChange(props.unitId, e.target.value || null)}
        className={selectClass}
      >
        <option value="">まちがえた手順</option>
        {unit?.steps.map((s) => (
          <option key={s.id} value={s.id}>
            {s.text}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Scan(props: {
  settings: Settings;
  aiReady: boolean | null;
  events: LearnEvent[];
  onSettings: (patch: Partial<Settings>) => void;
  onEvent: (e: NewLearnEvent | NewLearnEvent[]) => void;
}) {
  const { settings, aiReady, onSettings, onEvent } = props;
  const [items, setItems] = useState<Item[] | null>(null);
  // 切り取る前の写真
  const [pending, setPending] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState<{ unitId: string | null; stepId: string | null }>({ unitId: null, stepId: null });
  // どのテストの答案か（任意）。この画面で記録するまちがい全部に付ける
  const [testDraft, setTestDraft] = useState<TestDraft>(emptyTestDraft);
  const pastNames = useMemo(() => pastTestNames(props.events), [props.events]);

  // チェックマークの意味は先生によって違う。最初に本人に聞く
  if (!settings.checkMeans) {
    return (
      <section className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">はじめに</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">あなたの先生は、答案の ✓ をどちらの意味で付けますか？</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button tone="plain" onClick={() => onSettings({ checkMeans: "correct" })}>
            ✓ ＝ 正解
          </Button>
          <Button tone="plain" onClick={() => onSettings({ checkMeans: "wrong" })}>
            ✓ ＝ 間違い
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">あとから変えられます。</p>
      </section>
    );
  }

  const test = draftToTest(testDraft);
  const record = (unitId: string, stepId: string, problem?: string): NewLearnEvent => ({
    kind: "answer",
    unitId,
    source: "撮影",
    stepId,
    tested: [stepId],
    ...(problem ? { problem: problem.slice(0, 300) } : {}),
    ...(test ? { test } : {}),
  });
  const savedTo = test ? `（${testTitle(test)}）` : "";

  const pick = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setItems(null);
    setPending(file);
  };

  const send = async (rect: Parameters<typeof cropToJpeg>[1]) => {
    if (!pending) return;
    const file = pending;
    setPending(null);
    setLoading(true);
    try {
      const img = await cropToJpeg(file, rect);
      const res = await ai.scan({ imageBase64: img.base64, mediaType: img.mediaType, checkMeans: settings.checkMeans! });
      if (!res) {
        setError("AIにつながっていないため、写真を読み取れません。下から手で記録してください。");
        return;
      }
      setItems(res.items.map((it) => ({ ...it, keep: !it.correct && Boolean(it.unitId && it.stepId) })));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const update = (i: number, patch: Partial<Item>) => setItems((xs) => xs && xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const save = () => {
    const keep = (items ?? []).filter((x) => x.keep && x.unitId && x.stepId);
    onEvent(keep.map((x) => record(x.unitId!, x.stepId!, x.problem)));
    toast(`${keep.length}件を記録しました${savedTo}`);
    setItems(null);
  };

  const saveManual = () => {
    if (!manual.unitId || !manual.stepId) return;
    onEvent(record(manual.unitId, manual.stepId));
    toast(`記録しました${savedTo}`);
    setManual({ unitId: manual.unitId, stepId: null });
  };

  const off = aiReady === false;

  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">答案</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          テストの ×・✓ が付いた問題を AI が読み取り、間違えた手順を記録します。
        </p>
      </div>

      <div className="space-y-3">
        <TestForm value={testDraft} onChange={setTestDraft} pastNames={pastNames} />
        {!off && !settings.photoConsent ? (
          <Note className="space-y-3">
            <p className="text-sm font-semibold">写真を使う前に</p>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
              <li>写真は、選んだ範囲（問題の部分）だけを切り取って AI に送ります。名前の欄は入れないでください。</li>
              <li>このアプリは写真を保存しません。AI の会社は、規約にもとづき不正利用の確認のため一定期間保存することがあります。</li>
              <li>読み取った結果は、記録する前にあなたが確かめて直せます。</li>
            </ul>
            <Button className="h-10" onClick={() => onSettings({ photoConsent: true })}>
              同意して使う
            </Button>
          </Note>
        ) : pending ? (
          <Cropper file={pending} onSend={send} onCancel={() => setPending(null)} />
        ) : (
          <label
            className={cn(
              "flex h-36 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-center transition-colors",
              off ? "border-input text-muted-foreground" : "cursor-pointer border-primary/40 bg-card text-primary hover:bg-accent/60",
            )}
          >
            {loading ? (
              <>
                <Typing />
                <span className="text-sm">読み取っています</span>
              </>
            ) : (
              <>
                <Camera className="size-6" strokeWidth={1.8} />
                <span className="text-[15px] font-semibold">写真から読み取る</span>
                {off && <span className="text-xs">AI未接続のため使えません</span>}
              </>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              disabled={loading || off}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          名前は読み取らず、写真は保存しません。✓ の意味：{settings.checkMeans === "correct" ? "正解" : "間違い"}（
          <button className="underline underline-offset-2" onClick={() => onSettings({ checkMeans: null })}>
            変更
          </button>
          ）
        </p>
      </div>

      {error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}

      {items && (
        <div className="space-y-3">
          <SectionTitle>読み取った問題</SectionTitle>
          {items.length === 0 && <p className="text-sm text-muted-foreground">問題が見つかりませんでした。</p>}
          <ul className="space-y-2">
            {items.map((it, i) => (
              <li key={i}>
                <Card className="space-y-3 text-sm">
                  <div className="flex items-start gap-3">
                    <span className={cn("text-lg leading-none font-semibold", it.correct ? "text-good" : "text-bad")}>{MARK[it.mark]}</span>
                    <span className="flex-1 leading-relaxed"><MathText text={it.problem} /></span>
                  </div>
                  {!it.correct && (
                    <>
                      <StepPicker
                        unitId={it.unitId}
                        stepId={it.stepId}
                        onChange={(unitId, stepId) => update(i, { unitId, stepId, keep: Boolean(unitId && stepId) })}
                      />
                      <label className="flex items-center gap-2 text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={it.keep}
                          disabled={!it.unitId || !it.stepId}
                          onChange={(e) => update(i, { keep: e.target.checked })}
                          className="size-4 accent-[var(--ink-blue)]"
                        />
                        記録する
                      </label>
                    </>
                  )}
                </Card>
              </li>
            ))}
          </ul>
          <Button onClick={save} disabled={!items.some((x) => x.keep)}>
            記録する
          </Button>
        </div>
      )}

      <div>
        <SectionTitle>手で記録する</SectionTitle>
        <div className="space-y-2">
          <StepPicker unitId={manual.unitId} stepId={manual.stepId} onChange={(unitId, stepId) => setManual({ unitId, stepId })} />
          <Button tone="plain" onClick={saveManual} disabled={!manual.unitId || !manual.stepId}>
            記録する
          </Button>
        </div>
      </div>
    </section>
  );
}
