"use client";

// マイページの上：ログイン・新規登録・ログイン中の表示。
// ログインすると、記録がクラウドにも保存され、別の端末でも同じ記録が見られる。

import { Cloud, CloudOff, LogOut } from "lucide-react";
import { useState } from "react";
import type { AccountState } from "@/lib/cloud";
import { cn } from "@/lib/utils";
import { Button, Card } from "./ui";

export function AccountCard({ account }: { account: AccountState }) {
  if (!account.enabled) {
    return (
      <Card className="flex items-start gap-3">
        <CloudOff className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          記録はこの端末に保存しています。ログイン機能は準備中です。
        </p>
      </Card>
    );
  }
  if (!account.ready) return <div className="h-24 animate-pulse rounded-2xl bg-muted/60" />;
  return account.user ? <SignedIn account={account} /> : <SignInForm account={account} />;
}

function SignedIn({ account }: { account: AccountState }) {
  const u = account.user!;
  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        {u.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={u.photo} alt="" className="size-11 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-11 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {u.name.slice(0, 1)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{u.name}</p>
          {u.email && <p className="truncate text-xs text-muted-foreground">{u.email}</p>}
        </div>
        <button
          type="button"
          onClick={() => account.signOut()}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-3.5" />
          ログアウト
        </button>
      </div>
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Cloud className={cn("size-4", account.syncing ? "animate-pulse text-primary" : "text-good")} />
        {account.syncing ? "クラウドの記録と合わせています…" : "記録はクラウドにも保存されます。別の端末でも同じ記録が見られます。"}
      </p>
      {account.error && <p className="text-xs text-bad">{account.error}</p>}
    </Card>
  );
}

function SignInForm({ account }: { account: AccountState }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await (mode === "up" ? account.signUp(name, email, password) : account.signIn(email, password));
    setBusy(false);
  };

  const input = "h-11 w-full rounded-xl border border-border bg-background px-3 text-[15px] outline-none focus:border-primary";

  return (
    <Card className="space-y-4">
      <div>
        <p className="font-semibold">ログインして記録を保存</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          ログインすると、記録がクラウドにも保存され、スマホとパソコンなど別の端末でも続きができます。今この端末にある記録も引きつがれます。
        </p>
      </div>

      <Button
        tone="plain"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await account.signInGoogle();
          setBusy(false);
        }}
      >
        <GoogleMark />
        Google でログイン
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        またはメールアドレスで
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="grid grid-cols-2 rounded-xl bg-muted p-1 text-sm">
        {(["in", "up"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              account.clearError();
            }}
            className={cn("rounded-lg py-1.5 transition-colors", mode === m ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}
          >
            {m === "in" ? "ログイン" : "新規登録"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-2.5">
        {mode === "up" && (
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="ニックネーム（画面に出る名前）" className={input} autoComplete="nickname" />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="メールアドレス"
          className={input}
          autoComplete="email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "up" ? "パスワード（6文字以上）" : "パスワード"}
          className={input}
          autoComplete={mode === "up" ? "new-password" : "current-password"}
          minLength={6}
          required
        />
        {account.error && <p className="text-xs text-bad">{account.error}</p>}
        <Button type="submit" disabled={busy}>
          {mode === "up" ? "登録する" : "ログイン"}
        </Button>
      </form>
    </Card>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
