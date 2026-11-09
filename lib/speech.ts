"use client";

// 音声で入力する（話した言葉を文字にする）。
// いまはブラウザに入っている音声認識（Web Speech API）を使う。キーも料金もいらない。
//   ・使える：Chrome / Edge / Safari（iPhone・iPad をふくむ）。Firefox は使えない
//   ・Chrome では、声は文字にするために Google のサーバーに送られる
// 後で API の音声認識（Whisper など）に替えるときは、この中の createRecognizer だけを差し替える。
// 画面は useSpeech しか使わないので、画面のコードは変えなくてよい。

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// 音声認識の部品が満たす約束
export type Recognizer = {
  start: () => void;
  stop: () => void;
  // 確定した文（言い終えた区切り）と、途中の文（話している最中）
  onFinal: (text: string) => void;
  onInterim: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
};

type Handlers = Pick<Recognizer, "onFinal" | "onInterim" | "onEnd" | "onError">;

// ブラウザの音声認識。型はブラウザごとに名前が違うので最小限だけ書く
type BrowserResult = { isFinal: boolean; 0: { transcript: string } };
type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<BrowserResult> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function browserRecognitionClass(): (new () => BrowserRecognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => BrowserRecognition) | null;
}

export const speechSupported = () => browserRecognitionClass() !== null;

// エラーの種類を、生徒に見せる言葉に直す
export function speechErrorMessage(code: string): string {
  if (code === "not-allowed" || code === "service-not-allowed") return "マイクが許可されていません。ブラウザの設定でマイクを許可してください。";
  if (code === "no-speech") return "声が聞き取れませんでした。もう一度、マイクに近づいて話してください。";
  if (code === "audio-capture") return "マイクが見つかりません。";
  if (code === "network") return "通信できないため、音声入力が使えません。";
  return "音声入力がうまくいきませんでした。";
}

export function createRecognizer(handlers: Handlers, lang = "ja-JP"): Recognizer | null {
  const Cls = browserRecognitionClass();
  if (!Cls) return null;
  const rec = new Cls();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  const r: Recognizer = { ...handlers, start: () => rec.start(), stop: () => rec.stop() };
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) r.onFinal(res[0].transcript);
      else interim += res[0].transcript;
    }
    r.onInterim(interim);
  };
  rec.onend = () => r.onEnd();
  rec.onerror = (e) => {
    // 止めたときの "aborted" はエラーとして見せない
    if (e.error !== "aborted") r.onError(speechErrorMessage(e.error));
  };
  return r;
}

const noop = () => () => {};

// 画面から使う形。onText に確定した文が届く
export function useSpeech(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognizer | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  });

  // ブラウザで使えるか（サーバーで描くときは「使えない」として描き、ブラウザで描き直す）
  const supported = useSyncExternalStore(noop, speechSupported, () => false);
  useEffect(() => () => rec.current?.stop(), []);

  const start = useCallback(() => {
    setError(null);
    const r = createRecognizer({
      onFinal: (t) => onTextRef.current(t.trim()),
      onInterim: setInterim,
      onEnd: () => {
        setListening(false);
        setInterim("");
      },
      onError: setError,
    });
    if (!r) return setError("このブラウザは音声入力に対応していません。Chrome か Safari で開いてください。");
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError("音声入力を始められませんでした。");
    }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);

  return { supported, listening, interim, error, start, stop, toggle: listening ? stop : start };
}

// 確定した文を、いま書いてある文のうしろにつなぐ（文の切れ目に「。」を足す）
export function appendSpoken(current: string, spoken: string): string {
  const s = spoken.trim();
  if (!s) return current;
  if (!current) return s;
  return /[。、！？!?\s]$/.test(current) ? current + s : `${current}。${s}`;
}
