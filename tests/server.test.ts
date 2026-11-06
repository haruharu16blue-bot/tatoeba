// サーバー側の、AIを呼ばない部分のテスト（AIの出力をプログラムで整える・検査する所）

import { describe, expect, it } from "vitest";
import { unitById } from "@/lib/catalog";
import type { DialogueRequest } from "@/lib/contracts";
import { offlineJudge, offlineTrend } from "@/lib/offline";
import { settle } from "@/lib/server/dialogue";
import { createCache, rateLimit } from "@/lib/server/guards";
import { isCorrect, scrubPersonal } from "@/lib/server/scan";
import { numbersAreGrounded } from "@/lib/server/trend";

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

describe("傾向の文章", () => {
  const tally = {
    tally: [
      { unitTitle: "二次方程式", stepText: "判別式 b²−4ac を先に計算する", skillName: "符号", count: 3 },
      { unitTitle: "一次方程式", stepText: "符号を変える", skillName: "符号", count: 2 },
    ],
  };
  it("渡した回数・その合計・手順名にある数字だけなら通す", () => {
    expect(numbersAreGrounded("符号で3回と2回、合わせて5回です。b²−4ac に注意。", tally)).toBe(true);
  });
  it("知らない数字が出てきたら通さない", () => {
    expect(numbersAreGrounded("符号で7回間違えています。", tally)).toBe(false);
  });
  it("オフライン版は、単元をまたいだ共通点を言う", () => {
    expect(offlineTrend(tally)).toContain("二次方程式・一次方程式");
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
