"use client";

import { AnimatePresence, motion } from "framer-motion";
import { KeyRound, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, type Role } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/toast";

type Tab = "login" | "register" | "basic";

export default function AuthPage() {
  const [tab, setTab] = useState<Tab>("login");
  const { login, register, user } = useAuth();
  const toast = useToast();
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [submitting, setSubmitting] = useState(false);
  const [basicResult, setBasicResult] = useState<
    | { ok: true; message: string; secret: string }
    | { ok: false; detail: string }
    | null
  >(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === "login") {
        await login(username, password);
        toast.success("Вход выполнен", `JWT получен для ${username}`);
        router.push("/dashboard");
      } else if (tab === "register") {
        await register(username, password, role);
        toast.success(
          "Пользователь создан",
          `${username} · роль: ${role}. Теперь можно войти.`,
        );
        setTab("login");
      } else {
        setBasicResult(null);
        try {
          const r = await api.loginBasic(username, password);
          setBasicResult({ ok: true, ...r });
          toast.success("Basic-Auth OK", r.message);
        } catch (err: any) {
          setBasicResult({ ok: false, detail: err?.detail ?? "failed" });
          toast.error("Basic-Auth отклонён", err?.detail ?? "");
        }
      }
    } catch (err: any) {
      toast.error("Ошибка", err?.detail ?? "Проверьте данные");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-10 md:grid-cols-[1.2fr,1fr]">
      <section>
        <span className="badge mb-4">
          <Lock className="h-3 w-3 text-accent" />
          /register · /login · /auth/login-basic
        </span>
        <h1 className="text-4xl font-semibold tracking-tight gradient-text">
          Войти / зарегистрироваться
        </h1>
        <p className="mt-3 max-w-md text-text-secondary">
          Три способа аутентификации из ТЗ: стандартный Basic-Auth, регистрация
          с bcrypt и JWT-логин — все работают с одной in-memory/SQLite базой.
        </p>

        {user && (
          <div className="mt-6 card p-4 text-sm">
            <div className="flex items-center gap-2 text-text-secondary">
              <ShieldCheck className="h-4 w-4 text-success" />
              Уже залогинен как{" "}
              <span className="text-text-primary font-medium">
                {user.username}
              </span>
              <span className="chip ml-1">{user.role}</span>
            </div>
          </div>
        )}

        <div className="mt-8 grid gap-3">
          <Hint
            label="Task 6.2 / 6.5"
            text="Пароли хранятся как bcrypt-хеш. Username сверяется через secrets.compare_digest()."
          />
          <Hint
            label="Task 6.5"
            text="/register — 1 запрос/мин, /login — 5 запросов/мин. После лимита приходит 429."
          />
          <Hint
            label="Task 6.4"
            text="JWT-токен действует 60 минут и хранится в localStorage."
          />
        </div>
      </section>

      <section className="card p-6 md:p-8">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-bg-sunken p-1">
          {(["login", "register", "basic"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                setBasicResult(null);
              }}
              className={cn(
                "relative rounded-lg px-3 py-2 text-sm transition-colors",
                tab === t ? "text-text-primary" : "text-text-secondary hover:text-text-primary",
              )}
            >
              {tab === t && (
                <motion.span
                  layoutId="auth-tab"
                  className="absolute inset-0 rounded-lg bg-white/10 border border-stroke-subtle"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              )}
              <span className="relative flex items-center justify-center gap-1.5">
                {t === "login" && <KeyRound className="h-3.5 w-3.5" />}
                {t === "register" && <UserPlus className="h-3.5 w-3.5" />}
                {t === "basic" && <Lock className="h-3.5 w-3.5" />}
                {t === "login" ? "JWT login" : t === "register" ? "Register" : "Basic"}
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label className="label">Username</label>
            <input
              className="input"
              autoComplete="username"
              placeholder="alice"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <div className="space-y-1.5">
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              autoComplete={tab === "register" ? "new-password" : "current-password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={4}
            />
          </div>

          <AnimatePresence initial={false}>
            {tab === "register" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-1.5 pt-1">
                  <label className="label">Role</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["admin", "user", "guest"] as Role[]).map((r) => (
                      <button
                        type="button"
                        key={r}
                        onClick={() => setRole(r)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-xs font-medium capitalize transition",
                          role === r
                            ? "border-accent bg-accent/10 text-text-primary"
                            : "border-stroke-subtle text-text-secondary hover:text-text-primary",
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-text-tertiary">
                    admin — CRUD + /admin/stats · user — CRUD todos · guest — read-only
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting
              ? "Ожидаем сервер…"
              : tab === "login"
              ? "Получить JWT"
              : tab === "register"
              ? "Зарегистрироваться"
              : "Проверить Basic-Auth"}
          </button>
        </form>

        <AnimatePresence>
          {basicResult && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={cn(
                "mt-4 rounded-xl border p-3 text-sm",
                basicResult.ok
                  ? "border-success/30 bg-success/5 text-text-primary"
                  : "border-danger/30 bg-danger/5 text-text-primary",
              )}
            >
              {basicResult.ok ? (
                <>
                  <div className="font-medium">{basicResult.message}</div>
                  <div className="text-text-secondary text-xs mt-0.5">
                    {basicResult.secret}
                  </div>
                </>
              ) : (
                <div>401 · {basicResult.detail}</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}

function Hint({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-stroke-subtle bg-bg-raised/40 p-3">
      <span className="chip shrink-0">{label}</span>
      <span className="text-sm text-text-secondary">{text}</span>
    </div>
  );
}
