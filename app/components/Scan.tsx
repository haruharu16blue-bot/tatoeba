"use client";

// 答案を撮る：×やチェックの付いた問題をAIが読み取り、本人が確認してから記録する。
// AIが使えないときは、手で選んで記録できる（仮の入口）。

import { Camera, PenLine } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { Lottie } from "@/components/lottie/Lottie";
import { ai } from "@/lib/ai";
import { UNITS, unitById } from "@/lib/catalog";
import type { ScanResponse } from "@/lib/contracts";
import type { Settings } from "@/lib/store";
import type { NewLearnEvent } from "@/lib/types";
import { Button, Paper, SectionTitle } from "./ui";

type Item = ScanResponse["items"][number] & { keep: boolean };

const MARK: Record<Item["mark"], string> = { circle: "○", cross: "×", check: "✓", none: "－" };

// 送る前に縮小する。通信量を減らし、細かい手書きの個人情報も読み取りにくくする
async function shrink(file: File): Promise<{ base64: string; mediaType: "image/jpeg" }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { base64: url.split(",")[1], mediaType: "image/jpeg" };
}

const readyUnits = UNITS.filter((u) => u.ready);

function StepPicker(props: {
  unitId: string | null;
  stepId: string | null;
  onChange: (unitId: string | null, stepId: string | null) => void;
}) {
  const unit = props.unitId ? unitById(props.unitId) : undefined;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <select
        value={props.unitId ?? ""}
        onChange={(e) => props.onChange(e.target.value || null, null)}
        className="rounded-lg border-2 border-input bg-card p-2"
      >
        <option value="">単元を選ぶ</option>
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
        className="rounded-lg border-2 border-input bg-card p-2 disabled:bg-muted"
      >
        <option value="">つまずいた手順</option>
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
  onSettings: (patch: Partial<Settings>) => void;
  onEvent: (e: NewLearnEvent | NewLearnEvent[]) => void;
}) {
  const { settings, aiReady, onSettings, onEvent } = props;
  const [items, setItems] = useState<Item[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState<{ unitId: string | null; stepId: string | null }>({ unitId: null, stepId: null });

  // チェックマークの意味は先生によって違う。最初に本人に聞く
  if (!settings.checkMeans) {
    return (
      <section className="space-y-4">
        <h1 className="font-hand text-[1.7rem] font-semibold">はじめに確認させてください</h1>
        <p>あなたの先生は、答案の ✓（チェック）をどちらの意味で付けますか？</p>
        <div className="grid grid-cols-2 gap-3">
          <Button tone="plain" className="h-20 flex-col gap-0" onClick={() => onSettings({ checkMeans: "correct" })}>
            <span className="font-hand text-2xl text-pen-green">✓</span>
            <span className="text-sm">正解の印</span>
          </Button>
          <Button tone="plain" className="h-20 flex-col gap-0" onClick={() => onSettings({ checkMeans: "wrong" })}>
            <span className="font-hand text-2xl text-pen-red">✓</span>
            <span className="text-sm">間違い・要復習の印</span>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">あとから変えられます。</p>
      </section>
    );
  }

  const record = (unitId: string, stepId: string): NewLearnEvent => ({
    kind: "answer",
    unitId,
    source: "撮影",
    stepId,
    tested: [stepId],
  });

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setItems(null);
    try {
      const img = await shrink(file);
      const res = await ai.scan({ imageBase64: img.base64, mediaType: img.mediaType, checkMeans: settings.checkMeans! });
      if (!res) {
        setError("写真の読み取りにはAIの接続が必要です。下の「手で記録する」を使ってください。");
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
    onEvent(keep.map((x) => record(x.unitId!, x.stepId!)));
    toast.success(`${keep.length}件を記録しました`);
    setItems(null);
  };

  const saveManual = () => {
    if (!manual.unitId || !manual.stepId) return;
    onEvent(record(manual.unitId, manual.stepId));
    toast.success("記録しました");
    setManual({ unitId: manual.unitId, stepId: null });
  };

  const off = aiReady === false;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-hand text-[1.7rem] font-semibold">答案を撮る</h1>
        <p className="mt-1 text-sm text-muted-foreground">×や✓の付いた問題をAIが読み取ります。名前は読み取らず、画像は読み取り後すぐに捨てます。</p>
      </div>

      <motion.label
        whileHover={off ? undefined : { scale: 1.01 }}
        whileTap={off ? undefined : { scale: 0.99 }}
        className={`block w-full rounded-2xl border-2 border-dashed p-8 text-center ${
          off ? "border-input bg-muted/50 text-muted-foreground" : "cursor-pointer border-primary/60 bg-accent text-accent-foreground"
        }`}
      >
        {loading ? (
          <span className="flex flex-col items-center gap-2">
            <Lottie name="thinking" size={120} height={44} loop />
            <span className="font-hand font-semibold">読み取り中…</span>
          </span>
        ) : (
          <span className="flex flex-col items-center gap-2">
            <Camera className="size-9" />
            <span className="font-bold">写真を撮る・選ぶ</span>
            {off && <span className="text-xs">AI未接続のため使えません</span>}
          </span>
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
      </motion.label>

      <p className="text-xs text-muted-foreground">
        ✓ の意味：{settings.checkMeans === "correct" ? "正解" : "間違い・要復習"}{" "}
        <button className="underline" onClick={() => onSettings({ checkMeans: null })}>
          変更
        </button>
      </p>

      {error && <p className="rounded-xl border border-pen-red/30 bg-[#fdeceb] p-3 text-sm text-pen-red">{error}</p>}

      {items && (
        <div className="space-y-3">
          <SectionTitle>読み取り結果を確認してください</SectionTitle>
          {items.length === 0 && <p className="text-sm text-muted-foreground">問題を見つけられませんでした。</p>}
          <ul className="space-y-2">
            {items.map((it, i) => (
              <motion.li key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Paper className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <span className={`font-hand text-xl font-semibold ${it.correct ? "text-pen-green" : "text-pen-red"}`}>{MARK[it.mark]}</span>
                    <span className="flex-1">{it.problem}</span>
                  </div>
                  {!it.correct && (
                    <>
                      <StepPicker
                        unitId={it.unitId}
                        stepId={it.stepId}
                        onChange={(unitId, stepId) => update(i, { unitId, stepId, keep: Boolean(unitId && stepId) })}
                      />
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={it.keep}
                          disabled={!it.unitId || !it.stepId}
                          onChange={(e) => update(i, { keep: e.target.checked })}
                          className="size-4 accent-primary"
                        />
                        記録する
                      </label>
                    </>
                  )}
                </Paper>
              </motion.li>
            ))}
          </ul>
          <Button tone="primary" onClick={save} disabled={!items.some((x) => x.keep)}>
            確認したものを記録する
          </Button>
        </div>
      )}

      <div>
        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <PenLine className="size-4" />
            手で記録する
          </span>
        </SectionTitle>
        <Paper className="space-y-3">
          <p className="text-xs text-muted-foreground">返ってきたテストの×を、単元と手順を選んで1問ずつ記録できます。</p>
          <StepPicker unitId={manual.unitId} stepId={manual.stepId} onChange={(unitId, stepId) => setManual({ unitId, stepId })} />
          <Button tone="ink" onClick={saveManual} disabled={!manual.unitId || !manual.stepId}>
            記録する
          </Button>
        </Paper>
      </div>
    </section>
  );
}
