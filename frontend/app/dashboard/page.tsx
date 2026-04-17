"use client";

import { motion } from "framer-motion";
import {
  Copy,
  LockKeyhole,
  LogIn,
  Shield,
  ShieldCheck,
  ShieldX,
  User,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/toast";

interface AreaCall {
  loading: boolean;
  ok: boolean | null;
  message?: string;
  status?: number;
}

export default function DashboardPage() {
  const { user, token, loading, refresh } = useAuth();
  const toast = useToast();
  const [areas, setAreas] = useState<Record<string, AreaCall>>({});

  useEffect(() => {
    if (!token) return;
    (async () => {
      const endpoints: [string, () => Promise<any>][] = [
        ["/protected_resource", () => api.protectedResource(token)],
        ["/user/area", () => api.userArea(token)],
        ["/guest/area", () => api.guestArea(token)],
        ["/admin/stats", () => api.adminStats(token)],
      ];
      setAreas(
        Object.fromEntries(
          endpoints.map(([p]) => [p, { loading: true, ok: null }]),
        ),
      );
      for (const [path, call] of endpoints) {
        try {
          const res = await call();
          setAreas((prev) => ({
            ...prev,
            [path]: {
              loading: false,
              ok: true,
              message:
                res?.message ??
                (path === "/admin/stats"
                  ? `users: ${res.total_users}, todos: ${res.total_todos}`
                  : "OK"),
            },
          }));
        } catch (err: any) {
          setAreas((prev) => ({
            ...prev,
            [path]: {
              loading: false,
              ok: false,
              status: err?.status ?? 500,
              message: err?.detail ?? "failed",
            },
          }));
        }
      }
    })();
  }, [token]);

  if (loading) {
    return <SkeletonDashboard />;
  }

  if (!user || !token) {
    return (
      <div className="card p-10 text-center space-y-4">
        <LockKeyhole className="mx-auto h-8 w-8 text-accent-glow" />
        <h2 className="text-2xl font-semibold">Нужен JWT</h2>
        <p className="text-text-secondary">
          Войдите, чтобы увидеть содержимое защищённых конечных точек.
        </p>
        <Link href="/auth" className="btn-primary inline-flex">
          <LogIn className="h-4 w-4" />
          Войти
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <section className="grid gap-5 md:grid-cols-[1.5fr,1fr]">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card relative overflow-hidden p-6 md:p-8"
        >
          <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative space-y-4">
            <span className="badge">
              <ShieldCheck className="h-3 w-3 text-accent" />
              Задание 6.4 — защищённый ресурс
            </span>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">
                Привет, {user.username}
              </h1>
              <p className="text-text-secondary">
                Это живые данные, полученные с FastAPI по JWT.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <KV label="ID" value={`#${user.id}`} />
              <KV label="Role" value={user.role} />
              <KV label="Token" value={`${token.slice(0, 18)}…`} />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.05 } }}
          className="card p-6 space-y-3"
        >
          <span className="label">JWT · Bearer</span>
          <div className="rounded-xl border border-stroke-subtle bg-bg-sunken p-3 font-mono text-[11px] leading-relaxed text-text-secondary break-all max-h-40 overflow-auto">
            {token}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(token);
                toast.success("JWT скопирован");
              }}
              className="btn-ghost flex-1"
            >
              <Copy className="h-4 w-4" />
              Скопировать
            </button>
            <button onClick={refresh} className="btn-ghost flex-1">
              Обновить
            </button>
          </div>
        </motion.div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-sm uppercase tracking-[0.18em] text-text-tertiary font-mono">
              RBAC · задание 7.1
            </h2>
            <p className="text-2xl font-semibold tracking-tight">
              Матрица доступа вашей роли
            </p>
          </div>
          <span className="chip">role · {user.role}</span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {Object.entries(areas).map(([endpoint, s]) => (
            <AreaCard key={endpoint} endpoint={endpoint} state={s} />
          ))}
        </div>
      </section>
    </div>
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-stroke-subtle bg-bg-sunken/60 p-3">
      <div className="label mb-1">{label}</div>
      <div className="font-mono text-sm text-text-primary truncate">{value}</div>
    </div>
  );
}

function AreaCard({ endpoint, state }: { endpoint: string; state: AreaCall }) {
  const Icon =
    state.ok === true ? ShieldCheck : state.ok === false ? ShieldX : Shield;
  return (
    <div
      className={cn(
        "card relative overflow-hidden p-5",
        state.ok === true && "border-success/20",
        state.ok === false && "border-danger/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Icon
              className={cn(
                "h-4 w-4",
                state.ok === true && "text-success",
                state.ok === false && "text-danger",
                state.ok === null && "text-text-tertiary animate-pulse",
              )}
            />
            <span className="font-mono text-sm">{endpoint}</span>
          </div>
          <p className="mt-2 text-sm text-text-secondary break-words">
            {state.loading ? "…" : state.message}
          </p>
        </div>
        <span
          className={cn(
            "chip shrink-0",
            state.ok === true && "text-success border-success/30 bg-success/10",
            state.ok === false && "text-danger border-danger/30 bg-danger/10",
          )}
        >
          {state.loading ? "..." : state.ok ? "200" : state.status ?? "ERR"}
        </span>
      </div>
    </div>
  );
}

function SkeletonDashboard() {
  return (
    <div className="space-y-8">
      <div className="card h-40 animate-pulse" />
      <div className="grid gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card h-24 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
