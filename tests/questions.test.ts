// 問題づくりの仕組みのテスト：英文法のルール生成、問題の検査、CSV の読み込み、演習の出し方

import { describe, expect, it } from "vitest";
import { unitById } from "@/lib/catalog";
import { csvRecords, parseCsv } from "@/lib/csv";
import { practiceFor, practicePool } from "@/lib/practice";
import { reviewedPractice, validateQuestion, type UnitQuestions } from "@/lib/questions";
import { seeded } from "@/lib/rng";
import { perfectChoices, SUBJECTS, VERBS } from "@/lib/units/present-perfect";

describe("英文法（現在完了）をルールで作る", () => {
  const he = SUBJECTS.find((s) => s.en === "He")!;
  const they = SUBJECTS.find((s) => s.en === "They")!;
  const know = VERBS.find((v) => v.base === "know")!;
  const be = VERBS.find((v) => v.base === "be")!;

  it("三人称単数は has、それ以外は have。過去分詞を使う", () => {
    expect(perfectChoices(he, know, "Ms. Sato", "since 2020", true).answer).toBe("has known");
    expect(perfectChoices(they, know, "Ms. Sato", "for three years", true).answer).toBe("have known");
  });
  it("ago・yesterday など終わった時を表す語なら過去形", () => {
    expect(perfectChoices(he, know, "this song", "two years ago", false).answer).toBe("knew");
    expect(perfectChoices(they, be, "busy", "yesterday", false).answer).toBe("were");
    expect(perfectChoices(he, be, "busy", "yesterday", false).answer).toBe("was");
  });
  it("誤答はそれぞれ手順のミスに対応する", () => {
    const made = perfectChoices(he, know, "Ms. Sato", "since 2020", true);
    const by = Object.fromEntries(made.options.map((o) => [o.label, o.mistakeStep]));
    expect(by).toEqual({ "has known": null, "have known": "p1", "has knew": "p2", knew: "p3" });
  });
  it("すべての主語・動詞・時の組み合わせで、選択肢がかぶらず検査に通る", () => {
    const unit = unitById("english-present-perfect")!;
    for (const s of SUBJECTS)
      for (const v of VERBS)
        for (const continuing of [true, false]) {
          const made = perfectChoices(s, v, v.rest[0], continuing ? "since 2020" : "last week", continuing);
          expect(validateQuestion(unit, { prompt: made.display, options: made.options })).toEqual([]);
        }
  });
});

describe("問題の検査", () => {
  const unit = unitById("social-cause-effect")!;
  const ok = {
    prompt: "問",
    options: [
      { label: "正", mistakeStep: null },
      { label: "誤1", mistakeStep: "h1" },
      { label: "誤2", mistakeStep: "h2" },
    ],
  };
  it("正しい形なら問題なし", () => {
    expect(validateQuestion(unit, ok)).toEqual([]);
  });
  it("正解が2つ・知らない手順ID・同じ選択肢・空の問題文を見つける", () => {
    const bad = {
      prompt: " ",
      options: [
        { label: "正", mistakeStep: null },
        { label: "正", mistakeStep: null },
        { label: "誤", mistakeStep: "zz" },
      ],
    };
    const problems = validateQuestion(unit, bad).join("\n");
    expect(problems).toContain("問題文が空");
    expect(problems).toContain("正解がちょうど1つ");
    expect(problems).toContain("「zz」がこの単元にありません");
    expect(problems).toContain("同じ選択肢");
  });
});

describe("CSV を読む", () => {
  it("BOM・カンマや改行を含む項目・\"\" に対応する", () => {
    const rows = parseCsv('﻿a,b\r\n"x, y","1行目\n2行目"\r\n"say ""hi""",z\r\n\r\n');
    expect(rows).toEqual([
      ["a", "b"],
      ["x, y", "1行目\n2行目"],
      ['say "hi"', "z"],
    ]);
  });
  it("見出しで読み、行番号（表計算ソフトの行）を付ける", () => {
    expect(csvRecords("名前,値\n山,1\n川,2\n")).toEqual([
      { line: 2, values: { 名前: "山", 値: "1" } },
      { line: 3, values: { 名前: "川", 値: "2" } },
    ]);
  });
});

describe("演習の出し方", () => {
  const unit = unitById("social-cause-effect")!;
  const data = (reviewed: boolean): Record<string, UnitQuestions> => ({
    [unit.id]: {
      unitId: unit.id,
      questions: [
        {
          id: "q001",
          prompt: "追加の問題",
          options: [
            { label: "正", mistakeStep: null },
            { label: "誤1", mistakeStep: "h1" },
            { label: "誤2", mistakeStep: "h2" },
          ],
          source: "teacher",
          reviewed,
          createdAt: "",
        },
      ],
    },
  });
  it("確認済みの追加問題だけが混ざる", () => {
    expect(reviewedPractice(unit.id, data(false))).toHaveLength(0);
    expect(practicePool(unit, data(true)).map((p) => p.display)).toContain("追加の問題");
    expect(practicePool(unit, data(false)).map((p) => p.display)).not.toContain("追加の問題");
  });
  it("用意済みの問題しかない単元でも、追加問題が出ることがある", () => {
    const shown = new Set(Array.from({ length: 200 }, (_, i) => practiceFor(unit, seeded(i), data(true))!.display));
    expect(shown.has("追加の問題")).toBe(true);
  });
  it("プログラムで作る単元は、追加問題が無ければ毎回プログラムの問題", () => {
    const quad = unitById("math-quadratic")!;
    for (let i = 0; i < 50; i++) expect(practiceFor(quad, seeded(i), {})!.display).toMatch(/x/);
  });
});
