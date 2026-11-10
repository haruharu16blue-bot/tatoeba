// 問題の図：数字がこわれていない・答えを図に書いていない・形が正しい
import { describe, expect, it } from "vitest";
import { UNITS } from "@/lib/catalog";
import { bisectorFigure, chordsFigure, secantFigure, triFromSAS, triFromSides, type Figure, type Pt } from "@/lib/figure";
import { normalize } from "@/lib/guard";
import { seeded } from "@/lib/rng";

const points = (f: Figure): Pt[] =>
  f.items.flatMap((it) =>
    it.t === "line" || it.t === "fill" ? it.pts : it.t === "circle" ? [it.c] : it.t === "arrow" ? [it.from, it.to] : "at" in it ? [it.at] : [],
  );
const labels = (f: Figure) => f.items.flatMap((it) => (it.t === "label" ? [it.text] : []));
const dist = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);

describe("図のある単元", () => {
  const withFig = UNITS.filter((u) => u.makePractice && u.makeDiagnostic);
  it("図は6単元で出て、数字がこわれず、答えを書いていない", () => {
    const units = new Set<string>();
    for (const u of withFig) {
      for (let seed = 1; seed <= 200; seed++) {
        const p = u.makePractice!(seeded(seed));
        if (!p.figure) continue;
        units.add(u.id);
        for (const [x, y] of points(p.figure)) {
          expect(Number.isFinite(x) && Number.isFinite(y), `${u.id} seed ${seed}`).toBe(true);
        }
        // 図の数字は、どれも問題文に書いてある数字（答えは「?」で隠している）
        const given = normalize(p.display);
        for (const t of labels(p.figure).filter((t) => /\d/.test(t))) expect(given, `${u.id} seed ${seed}: ${t}`).toContain(normalize(t));
        expect(labels(p.figure).filter((t) => t === "?").length).toBeLessThanOrEqual(1);
      }
    }
    expect(units.size).toBeGreaterThanOrEqual(6);
  });

  it("問題に図が出る単元は、解説の例題にも図がある", () => {
    for (const u of withFig) {
      const hasFig =
        (u.makeDiagnostic!(seeded(1)) ?? []).some((q) => q.figure) ||
        Array.from({ length: 30 }, (_, i) => u.makePractice!(seeded(i + 1))).some((p) => p.figure);
      if (hasFig) expect(u.exampleFigure, `${u.id} に例題の図がない`).toBeDefined();
    }
  });

  it("例題の図の点は、どれもふつうの数", () => {
    for (const u of UNITS.filter((x) => x.exampleFigure)) {
      for (const [x, y] of points(u.exampleFigure!)) expect(Number.isFinite(x) && Number.isFinite(y), u.id).toBe(true);
    }
  });

  it("例題の図がある単元は、例題の数字と合っている", () => {
    for (const u of UNITS.filter((x) => x.exampleFigure)) {
      for (const t of labels(u.exampleFigure!).filter((t) => /^\d+$/.test(t))) expect(u.example, u.id).toContain(t);
    }
  });
});

describe("形", () => {
  it("3辺から作った三角形は、その長さになる", () => {
    const T = triFromSides(5, 4, 6);
    expect(dist(T.B, T.C)).toBeCloseTo(5);
    expect(dist(T.C, T.A)).toBeCloseTo(4);
    expect(dist(T.A, T.B)).toBeCloseTo(6);
  });

  it("2辺とその間の角から作った三角形は、その長さと角になる", () => {
    const T = triFromSAS(3, 5, 60);
    expect(dist(T.A, T.C)).toBeCloseTo(3);
    expect(dist(T.A, T.B)).toBeCloseTo(5);
    expect(dist(T.B, T.C)).toBeCloseTo(Math.sqrt(19));
  });

  it("角の二等分線の D は、BD : DC = AB : AC に分ける", () => {
    const f = bisectorFigure(5, 4, 6, {});
    const D = f.items.find((it) => it.t === "dot")!;
    const tri = f.items[0] as { pts: Pt[] };
    const [, B, C] = tri.pts;
    expect(dist(B, (D as { at: Pt }).at) / dist((D as { at: Pt }).at, C)).toBeCloseTo(6 / 4);
  });

  it("方べきの図：交わる弦の端は円の上にあり、長さも問題どおり", () => {
    const f = chordsFigure(4, 3, 2, 6, ["", "", "", ""]);
    const circle = f.items.find((it) => it.t === "circle") as { c: Pt; r: number };
    const P = (f.items.find((it) => it.t === "dot") as { at: Pt }).at;
    const [AB, CD] = f.items.filter((it) => it.t === "line") as { pts: Pt[] }[];
    for (const p of [...AB.pts, ...CD.pts]) expect(dist(p, circle.c)).toBeCloseTo(circle.r);
    expect(dist(P, AB.pts[0])).toBeCloseTo(4);
    expect(dist(P, AB.pts[1])).toBeCloseTo(3);
    expect(dist(P, CD.pts[0])).toBeCloseTo(2);
    expect(dist(P, CD.pts[1])).toBeCloseTo(6);
  });

  it("方べきの図：接線は円に接し、割線の点は円の上", () => {
    const f = secantFigure(2, 3, { tangent: true, label: "?" }, ["2", "3"]);
    const circle = f.items.find((it) => it.t === "circle") as { c: Pt; r: number };
    const P = (f.items.find((it) => it.t === "dot") as { at: Pt }).at;
    const [secant, tangent] = f.items.filter((it) => it.t === "line") as { pts: Pt[] }[];
    expect(dist(secant.pts[1], circle.c)).toBeCloseTo(circle.r);
    const T = tangent.pts[1];
    expect(dist(T, circle.c)).toBeCloseTo(circle.r);
    expect(dist(P, T) ** 2).toBeCloseTo(2 * 5);
  });
});
