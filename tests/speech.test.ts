// 音声入力：話した文のつなぎ方と、ブラウザの音声認識の受け取り方
import { afterEach, describe, expect, it } from "vitest";
import { appendSpoken, createRecognizer, speechErrorMessage } from "@/lib/speech";

describe("話した文のつなぎ方", () => {
  it("空なら話した文そのまま、文の途中なら「。」でつなぐ", () => {
    expect(appendSpoken("", " まず展開する ")).toBe("まず展開する");
    expect(appendSpoken("まず展開する", "次にまとめる")).toBe("まず展開する。次にまとめる");
    expect(appendSpoken("まず展開する。", "次にまとめる")).toBe("まず展開する。次にまとめる");
    expect(appendSpoken("まず、", "展開する")).toBe("まず、展開する");
    expect(appendSpoken("まず", "  ")).toBe("まず");
  });
  it("エラーを生徒向けの言葉にする", () => {
    expect(speechErrorMessage("not-allowed")).toContain("マイク");
    expect(speechErrorMessage("unknown")).toContain("うまくいきません");
  });
});

describe("ブラウザの音声認識", () => {
  const g = globalThis as Record<string, unknown>;
  afterEach(() => delete g.window);

  it("対応していないブラウザでは作らない", () => {
    g.window = {};
    expect(createRecognizer({ onFinal() {}, onInterim() {}, onEnd() {}, onError() {} })).toBeNull();
  });

  it("確定した文と途中の文を分けて渡し、止めたときの aborted はエラーにしない", () => {
    let inst: Record<string, (e?: unknown) => void> & { lang?: string } = {};
    g.window = {
      webkitSpeechRecognition: class {
        constructor() {
          inst = this as never;
        }
        start() {}
        stop() {}
      },
    };
    const got = { final: [] as string[], interim: [] as string[], errors: [] as string[] };
    createRecognizer({ onFinal: (t) => got.final.push(t), onInterim: (t) => got.interim.push(t), onEnd() {}, onError: (m) => got.errors.push(m) });
    expect(inst.lang).toBe("ja-JP");
    inst.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "まず展開する" } }, { isFinal: false, 0: { transcript: "次に" } }] });
    inst.onerror({ error: "aborted" });
    inst.onerror({ error: "no-speech" });
    expect(got.final).toEqual(["まず展開する"]);
    expect(got.interim).toEqual(["次に"]);
    expect(got.errors).toHaveLength(1);
  });
});
