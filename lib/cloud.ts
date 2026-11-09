"use client";

// ログインと、記録のクラウド保存（Firebase）。
// ・Firebase の設定（NEXT_PUBLIC_FIREBASE_*）が無いときは、ログインを出さず、今までどおり端末の中だけに記録する
// ・ログインすると、端末の記録とクラウドの記録を id で合わせ、以後ふえた記録をクラウドにも書く
//   → 別の端末でログインしても、同じ記録が見られる
// ・クラウドの置き場所：users/{uid}/events/{記録の id}。本人しか読み書きできない（firestore.rules）

import { type FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import {
  type Auth,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { collection, doc, type Firestore, getDocs, getFirestore, writeBatch } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { EventsSchema, getEvents, mergeEvents, subscribeEvents } from "@/lib/store";
import type { LearnEvent } from "@/lib/types";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const cloudEnabled = Boolean(config.apiKey && config.projectId && config.authDomain);

let app: FirebaseApp | null = null;
function fb(): { auth: Auth; db: Firestore } {
  app ??= getApps().length ? getApp() : initializeApp(config);
  return { auth: getAuth(app), db: getFirestore(app) };
}

// Firebase のエラーを、生徒に見せる言葉に直す
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  const table: Record<string, string> = {
    "auth/invalid-email": "メールアドレスの形が正しくありません。",
    "auth/missing-password": "パスワードを入れてください。",
    "auth/weak-password": "パスワードは6文字以上にしてください。",
    "auth/email-already-in-use": "このメールアドレスはもう登録されています。「ログイン」から入ってください。",
    "auth/invalid-credential": "メールアドレスかパスワードがちがいます。",
    "auth/user-not-found": "メールアドレスかパスワードがちがいます。",
    "auth/wrong-password": "メールアドレスかパスワードがちがいます。",
    "auth/too-many-requests": "何度も失敗したため、しばらく使えません。時間をおいてください。",
    "auth/popup-closed-by-user": "ログインの画面が閉じられました。",
    "auth/cancelled-popup-request": "ログインの画面が閉じられました。",
    "auth/popup-blocked": "ログインの画面が開けませんでした。ポップアップを許可してください。",
    "auth/network-request-failed": "通信できませんでした。電波のよい所でもう一度。",
    "auth/unauthorized-domain": "このアドレスからはログインできない設定です（Firebase の承認済みドメインに追加が必要）。",
    "auth/operation-not-allowed": "このログイン方法は、まだ使えるように設定されていません。",
  };
  return table[code] ?? "ログインできませんでした。もう一度ためしてください。";
}

// ── 記録の同期
const BATCH = 400; // Firestore の1回の書き込みは500件まで

async function upload(db: Firestore, uid: string, events: LearnEvent[]) {
  for (let i = 0; i < events.length; i += BATCH) {
    const b = writeBatch(db);
    for (const e of events.slice(i, i + BATCH)) b.set(doc(db, "users", uid, "events", e.id), JSON.parse(JSON.stringify(e)));
    await b.commit();
  }
}

// ログインしたら呼ぶ。クラウドの記録を取り込み、端末にしかない記録を上げ、以後ふえた分も上げ続ける。戻り値で止める
export async function startSync(uid: string, onError: (m: string) => void): Promise<() => void> {
  const { db } = fb();
  const col = collection(db, "users", uid, "events");
  const snap = await getDocs(col);
  const parsed = EventsSchema.safeParse(snap.docs.map((d) => d.data()));
  const remote = parsed.success ? parsed.data : [];
  const synced = new Set(remote.map((e) => e.id));
  mergeEvents(remote);
  const localOnly = getEvents().filter((e) => !synced.has(e.id));
  localOnly.forEach((e) => synced.add(e.id));
  await upload(db, uid, localOnly);

  return subscribeEvents(() => {
    const fresh = getEvents().filter((e) => !synced.has(e.id));
    if (fresh.length === 0) return;
    fresh.forEach((e) => synced.add(e.id));
    upload(db, uid, fresh).catch(() => onError("記録をクラウドに保存できませんでした。通信できるときに、もう一度開いてください。"));
  });
}

// クラウドの記録を全部消す（マイページの「記録を消す」で、ログイン中なら一緒に消す）
export async function clearCloud(uid: string) {
  const { db } = fb();
  const snap = await getDocs(collection(db, "users", uid, "events"));
  for (let i = 0; i < snap.docs.length; i += BATCH) {
    const b = writeBatch(db);
    snap.docs.slice(i, i + BATCH).forEach((d) => b.delete(d.ref));
    await b.commit();
  }
}

// ── 画面から使う形
export type Account = { uid: string; name: string; email: string | null; photo: string | null };
const toAccount = (u: User): Account => ({
  uid: u.uid,
  name: u.displayName || u.email?.split("@")[0] || "あなた",
  email: u.email,
  photo: u.photoURL,
});

export function useAccount() {
  const [user, setUser] = useState<Account | null>(null);
  const [ready, setReady] = useState(!cloudEnabled);
  // 同期が終わった人の uid（ログイン直後は、これが今の人と違う＝同期中）
  const [syncedUid, setSyncedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ログインの状態を見張る
  useEffect(() => {
    if (!cloudEnabled) return;
    return onAuthStateChanged(fb().auth, (u) => {
      setUser(u ? toAccount(u) : null);
      setReady(true);
    });
  }, []);

  // ログイン中は記録を同期する
  useEffect(() => {
    if (!user) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    startSync(user.uid, setError)
      .then((s) => (cancelled ? s() : (stop = s)))
      .catch(() => setError("クラウドの記録を読み込めませんでした。"))
      .finally(() => setSyncedUid(user.uid));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [user]);

  const run = useCallback(async (f: () => Promise<unknown>) => {
    setError(null);
    try {
      await f();
      return true;
    } catch (e) {
      setError(authErrorMessage(e));
      return false;
    }
  }, []);

  return {
    enabled: cloudEnabled,
    ready,
    user,
    syncing: user !== null && syncedUid !== user.uid,
    error,
    clearError: () => setError(null),
    signUp: (name: string, email: string, password: string) =>
      run(async () => {
        const cred = await createUserWithEmailAndPassword(fb().auth, email, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
          setUser(toAccount(cred.user));
        }
      }),
    signIn: (email: string, password: string) => run(() => signInWithEmailAndPassword(fb().auth, email, password)),
    signInGoogle: () => run(() => signInWithPopup(fb().auth, new GoogleAuthProvider())),
    signOut: () => run(() => fbSignOut(fb().auth)),
    clearCloud: () => (user ? run(() => clearCloud(user.uid)) : Promise.resolve(true)),
  };
}

export type AccountState = ReturnType<typeof useAccount>;
