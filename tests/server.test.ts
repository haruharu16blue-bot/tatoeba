// サーバー側の、AIを呼ばない部分のテスト（AIの出力をプログラムで整える・検査する所）

import { describe, expect, it } from "vitest";
import { unitById } from "@/lib/catalog";
import type { DialogueRequest } from "@/lib/contracts";
import { offlineJudge } from "@/lib/offline";
import { settle } from "@/lib/server/dialogue";
import { createCache, rateLimit } from "@/lib/server/guards";
import { isCorrect, scrubPersonal } from "@/lib/server/scan";
import { summarizeTrend } from "@/lib/trend";

const unit = unitById("math-quadratic")!;
const req = (prev: DialogueRequest["prev"]): DialogueRequest => ({
  unitId: unit.id,
  problem: "x² − 4x + 1 = 0",
  answer: "x = 2 ± √3",
  turns: [{ student: "解の公式に入れる" }],
  prev,
});

describe("対話の判定を整える", () => {
  it("一度「言えた」手順は、AIが missing と言っても said のまま", () => {
    const out = settle(unit, req([{ stepId: "s1", status: "said" }]), {
      steps: [{ stepId: "s1", status: "missing" }],
      focus: "s2",
      question: "?",
    });
    expect(out.steps.find((s) => s.stepId === "s1")!.status).toBe("said");
  });

  it("手順リストの順に並べ、知らない手順は捨て、足りない手順は missing", () => {
    const out = settle(unit, req(null), {
      steps: [
        { stepId: "s4", status: "said" },
        { stepId: "zz", status: "said" },
      ],
      focus: null,
      question: "?",
    });
    expect(out.steps.map((s) => s.stepId)).toEqual(["s1", "s2", "s3", "s4", "s5"]);
    expect(out.steps.map((s) => s.status)).toEqual(["missing", "missing", "missing", "said", "missing"]);
  });

  it("AIの焦点が「言えた」手順なら、いちばん前の抜けに直す", () => {
    const out = settle(unit, req([{ stepId: "s1", status: "said" }]), { steps: [], focus: "s1", question: "?" });
    expect(out.focus).toBe("s2");
  });

  it("全部言えたら焦点は null", () => {
    const all = unit.steps.map((s) => ({ stepId: s.id, status: "said" as const }));
    expect(settle(unit, req(all), { steps: [], focus: "s3", question: "?" }).focus).toBeNull();
  });
});

describe("オフライン判定", () => {
  it("キーワードが出てきた手順を「言えた」にする", () => {
    const steps = offlineJudge(unit, { turns: [{ student: "まず右辺を0にして、符号に気をつけて読む" }], prev: null });
    expect(steps.filter((s) => s.status === "said").map((s) => s.stepId)).toEqual(["s1", "s2"]);
  });
});

describe("答案の読み取り", () => {
  it("✓ の意味は本人の設定で決まる", () => {
    expect(isCorrect("check", "correct")).toBe(true);
    expect(isCorrect("check", "wrong")).toBe(false);
    expect(isCorrect("cross", "correct")).toBe(false);
    expect(isCorrect("circle", "wrong")).toBe(true);
  });
  it("名前や番号が混ざっていたら消す", () => {
    expect(scrubPersonal("氏名：山田太郎 問3")).not.toContain("山田");
    expect(scrubPersonal("出席番号 12 問1")).not.toContain("12");
  });
});

describe("共通点の文章（AIを使わない）", () => {
  const tally = {
    tally: [
      { unitTitle: "二次方程式", stepText: "a, b, c を符号ごと読み取る", skillName: "符号", count: 3 },
      { unitTitle: "一次方程式", stepText: "符号を変える", skillName: "符号", count: 2 },
      { unitTitle: "一次方程式", stepText: "係数で割る", skillName: "約分", count: 1 },
    ],
  };
  it("単元をまたいで同じ力でまちがえていれば、合計し、いちばん多い手順を例に添える", () => {
    expect(summarizeTrend(tally)).toBe("二次方程式・一次方程式で、符号に関わる所を計5回まちがえています。いちばん多いのは「a, b, c を符号ごと読み取る」の所です。");
  });
  it("1つの単元だけなら、単元とその手順を言う", () => {
    expect(summarizeTrend({ tally: [tally.tally[2]] })).toBe("一次方程式の「係数で割る」の所で1回まちがえています。");
  });
  it("記録が無ければそう言う", () => {
    expect(summarizeTrend({ tally: [] })).toBe("まだ記録がありません。");
  });
});

describe("回数制限とキャッシュ", () => {
  it("1分に limit 回を超えたら止める", () => {
    const key = `t-${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(key, 3).ok).toBe(true);
    expect(rateLimit(key, 3).ok).toBe(false);
  });
  it("キャッシュは上限を超えたら古いものから捨てる", () => {
    const c = createCache<number>(2, 60_000);
    c.set("a", 1);
    c.set("b", 2);
    c.get("a");
    c.set("c", 3);
    expect(c.get("b")).toBeUndefined();
    expect(c.get("a")).toBe(1);
  });
});
