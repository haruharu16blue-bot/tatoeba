"use client";

// 答案が「いつの・何のテストか」を書く欄。全部任意で、書かなくても記録できる。
// 種類を選ぶと、この答案から記録するまちがいにテストの情報が付く（マイページでテストごとに見られる）。

import { X } from "lucide-react";
import { TEST_KINDS, today } from "@/lib/testInfo";
import type { TestInfo, TestKind } from "@/lib/types";
import { cn } from "@/lib/utils";

export type TestDraft = { kind: TestKind | null; name: string; date: string; score: string };

export const emptyTestDraft = (): TestDraft => ({ kind: null, name: "", date: today(), score: "" });

// 書いた内容を記録の形にする。種類を選んでいなければ付けない
export function draftToTest(d: TestDraft): TestInfo | undefined {
  if (!d.kind) return undefined;
  const score = d.score.trim() === "" ? undefined : Number(d.score);
  return {
    kind: d.kind,
    name: d.name.trim().slice(0, 40),
    date: /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : today(),
    ...(score !== undefined && Number.isFinite(score) && score >= 0 && score <= 1000 ? { score } : {}),
  };
}

const inputClass = "h-11 w-full rounded-xl border border-input bg-card px-3 text-[15px] outline-none focus:border-primary";

export function TestForm(props: { value: TestDraft; onChange: (d: TestDraft) => void; pastNames: string[] }) {
  const { value: d, onChange, pastNames } = props;
  const set = (patch: Partial<TestDraft>) => onChange({ ...d, ...patch });

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">どのテストの答案？</p>
        {d.kind ? (
          <button
            type="button"
            onClick={() => onChange({ ...d, kind: null })}
            className="flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            書かない
          </button>
        ) : (
          <span className="text-xs text-muted-foreground">書かなくても記録できます</span>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="テストの種類">
        {TEST_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={d.kind === k}
            onClick={() => set({ kind: d.kind === k ? null : k })}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              d.kind === k
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-accent/60",
            )}
          >
            {k}
          </button>
        ))}
      </div>

      {d.kind && (
        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <label className="block">
            <span className="mb-1 block text-xs text-muted-foreground">名前（任意）</span>
            <input
              value={d.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={40}
              list="tatoeba-test-names"
              placeholder={d.kind === "中間" || d.kind === "期末" ? `例：2学期${d.kind}` : "例：数学 第3回"}
              className={inputClass}
            />
            <datalist id="tatoeba-test-names">
              {pastNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted-foreground">受けた日</span>
            <input
              type="date"
              value={d.date}
              max={today()}
              onChange={(e) => set({ date: e.target.value })}
              className={cn(inputClass, "sm:w-40")}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted-foreground">点数（任意）</span>
            <input
              inputMode="numeric"
              value={d.score}
              onChange={(e) => set({ score: e.target.value.replace(/[^\d]/g, "").slice(0, 4) })}
              placeholder="－"
              className={cn(inputClass, "sm:w-24")}
            />
          </label>
        </div>
      )}
    </div>
  );
}
