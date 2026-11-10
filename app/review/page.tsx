// 確認ページ（先生・班向け）。生徒の画面からはリンクしない。公開URLの門番の内側にある。
// - AI の接続状況と、料金の上限・今日使った額
// - 全単元の手順・診断問題・演習の見本（答えと誤答の理由）
// - 事前に作った解説が、どこまで確認済みか

import Link from "next/link";
import { aiStatus } from "@/lib/ai";
import { offlineFallbackEnabled } from "@/lib/ai/config";
import { catalogProblems, stepOf, SUBJECTS, UNITS } from "@/lib/catalog";
import { explanationStatus } from "@/lib/explanations";
import { practiceFor } from "@/lib/practice";
import { questionStatus } from "@/lib/questions";
import { seeded } from "@/lib/rng";
import { skillById } from "@/lib/skills";
import { EXPLANATIONS } from "@/lib/units/explanations";
import { QUESTIONS } from "@/lib/units/questions";
import { cn } from "@/lib/utils";
import { FigureView } from "../components/FigureView";

export const dynamic = "force-dynamic";

const FN_LABEL: Record<string, string> = {
  dialogue: "対話（説明の判定）",
  scan: "答案の読み取り",
  explain: "解説（確認済みが無いとき）",
  "explain-gen": "解説の事前生成",
  "question-gen": "問題の下書き",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default async function ReviewPage() {
  const status = await aiStatus();
  const problems = catalogProblems();

  return (
    <main className="mx-auto max-w-3xl space-y-12 px-5 py-10 text-[15px]">
      <div>
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← アプリへ
        </Link>
        <h1 className="mt-3 text-2xl font-bold">確認ページ</h1>
        <p className="mt-1 text-sm text-muted-foreground">先生・班向け。AIの接続状況と、問題・答え・解説の中身を確かめるためのページです。</p>
      </div>

      <Section title="AIの接続状況">
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">機能</th>
                <th className="px-4 py-3 font-medium">会社:モデル</th>
                <th className="px-4 py-3 font-medium">状態</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(status.functions).map(([fn, s]) => (
                <tr key={fn} className="border-t border-border">
                  <td className="px-4 py-3">{FN_LABEL[fn] ?? fn}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {s.provider}:{s.model}
                    {!s.priced && <span className="ml-2 text-bad">（料金表に無い）</span>}
                  </td>
                  <td className={cn("px-4 py-3", s.ready ? "text-good" : "text-muted-foreground")}>
                    {s.provider === "mock" ? "モック（キー不要）" : s.ready ? "使える" : "APIキー未設定"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>
            1日の上限：${status.budget.dailyBudgetUsd}（今日 ${status.budget.spentTodayUsd.toFixed(4)} 使用）／1人1日 {status.budget.perUserDailyCalls}回
          </li>
          <li>利用量の保存先：{status.budget.store === "upstash" ? "Upstash（共有）" : "サーバーのメモリ（1台分・再起動で消える）"}</li>
          <li>AIが使えないときの簡易版：{offlineFallbackEnabled() ? "生徒に見せる" : "見せない（止める）"}</li>
        </ul>
        {problems.length > 0 && (
          <ul className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </Section>

      {SUBJECTS.map((subj) =>
        UNITS.filter((u) => u.subject === subj.id && u.ready).map((unit) => {
          const ex = explanationStatus(unit);
          const qs = questionStatus(unit.id);
          const exData = EXPLANATIONS[unit.id]?.steps ?? {};
          return (
            <Section key={unit.id} title={`${subj.name}／${unit.title}${unit.draft ? "（試作）" : ""}`}>
              <p className="-mt-2 font-mono text-xs text-muted-foreground">
                単元ID：{unit.id}　演習：{unit.makePractice ? "プログラムで作る" : "用意済みの問題から選ぶ"}
                {unit.bank ? `（用意済み ${unit.bank.length}問）` : ""}
              </p>
              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-semibold text-muted-foreground">手順</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  {unit.steps.map((s) => (
                    <li key={s.id}>
                      {s.text}
                      <span className="ml-2 text-xs text-muted-foreground">
                        [{s.id}] 力：{skillById(s.skill)?.name}
                      </span>
                      <p className="text-xs text-muted-foreground">用意済みの問い：{s.fallbackQuestion}</p>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5" data-example={unit.id}>
                <p className="text-xs font-semibold text-muted-foreground">例題（解説で使う）{unit.exampleFigure ? "" : "・図なし"}</p>
                <p className="mt-2 whitespace-pre-wrap font-medium">{unit.example}</p>
                {unit.exampleFigure && <FigureView figure={unit.exampleFigure} className="my-2 ml-0 max-w-[260px]" />}
              </div>

              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-semibold text-muted-foreground">診断問題（✓ が正解。ほかはどの手順のミスとして記録されるか）</p>
                <ol className="mt-2 space-y-4">
                  {unit.diagnostic.map((q, i) => (
                    <li key={i}>
                      <p className="whitespace-pre-wrap font-medium">
                        {i + 1}. {q.prompt}
                      </p>
                      {q.figure && <FigureView figure={q.figure} className="my-2 ml-0 max-w-[260px]" />}
                      <ul className="mt-1 space-y-0.5 text-sm">
                        {q.options.map((o) => (
                          <li key={o.label} className={cn(o.mistakeStep === null && "font-semibold text-good")}>
                            {o.mistakeStep === null ? "✓ " : "・"}
                            {o.label}
                            {o.mistakeStep && <span className="text-muted-foreground"> → {stepOf(unit, o.mistakeStep)?.text}</span>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-semibold text-muted-foreground">演習の見本（5問。生徒にはこのような形で出る）</p>
                <ol className="mt-2 space-y-3">
                  {Array.from({ length: 5 }, (_, i) => practiceFor(unit, seeded(1000 + i))!).map((p, i) => (
                    <li key={i} className="text-sm">
                      <p className="whitespace-pre-wrap font-medium">{p.display}</p>
                      <p className="text-good">✓ {p.answer}</p>
                      <p className="text-muted-foreground">
                        {p.options
                          .filter((o) => o.mistakeStep)
                          .map((o) => `${o.label}（${stepOf(unit, o.mistakeStep!)?.text}）`)
                          .join("　")}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-semibold text-muted-foreground">
                  追加の問題：
                  {qs.total === 0
                    ? "まだ無い（npm run gen:questions で AI に下書きさせる／npm run import:questions で表から取り込む）"
                    : `${qs.total}問中 ${qs.reviewed}問が確認済み（確認済みだけ生徒に出る）`}
                </p>
                {qs.total > 0 && (
                  <ol className="mt-2 space-y-3 text-sm">
                    {(QUESTIONS[unit.id]?.questions ?? []).map((q) => (
                      <li key={q.id}>
                        <p className="font-medium whitespace-pre-wrap">
                          <span className="font-mono text-xs text-muted-foreground">{q.id}</span> {q.prompt}
                          <span className={cn("ml-2 text-xs", q.reviewed ? "text-good" : "text-bad")}>{q.reviewed ? "確認済み" : "未確認"}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{q.source === "ai" ? `AIの下書き（${q.model}）` : "表から取り込み"}</span>
                        </p>
                        <ul className="mt-0.5 space-y-0.5">
                          {q.options.map((o) => (
                            <li key={o.label} className={cn(o.mistakeStep === null && "font-semibold text-good")}>
                              {o.mistakeStep === null ? "✓ " : "・"}
                              {o.label}
                              {o.mistakeStep && <span className="text-muted-foreground"> → {stepOf(unit, o.mistakeStep)?.text}</span>}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-semibold text-muted-foreground">
                  事前に作った解説：{ex.drafted === 0 ? "まだ無い（npm run gen:explanations で作る）" : `${ex.total}手順中 ${ex.reviewed} 手順が確認済み`}
                </p>
                {ex.drafted > 0 && (
                  <ol className="mt-2 space-y-3 text-sm">
                    {unit.steps.map((s) => {
                      const e = exData[s.id];
                      return (
                        <li key={s.id}>
                          <p className="font-medium">
                            {s.text}
                            <span className={cn("ml-2 text-xs", e?.reviewed ? "text-good" : "text-bad")}>
                              {e ? (e.reviewed ? "確認済み" : "未確認") : "無し"}
                            </span>
                          </p>
                          {e && (
                            <>
                              <p>ふつう：{e.normal}</p>
                              <p>苦手な人向け：{e.detailed}</p>
                              <p className="text-xs text-muted-foreground">{e.model}</p>
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </Section>
          );
        }),
      )}
    </main>
  );
}
