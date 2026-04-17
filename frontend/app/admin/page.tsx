"use client";

import { motion } from "framer-motion";
import { Crown, LockKeyhole, LogIn, RefreshCw, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/toast";

interface Stats {
  admin: string;
  total_users: number;
  total_todos: number;
  users_by_role: Record<string, number>;
}

const ROLES: Array<{ key: "admin" | "user" | "guest"; color: string }> = [
  { key: "admin", color: "from-amber-500/30 to-amber-700/10 border-amber-400/30" },
  { key: "user", color: "from-sky-500/20 to-sky-700/5 border-sky-400/30" },
  { key: "guest", color: "from-slate-500/20 to-slate-700/5 border-stroke-subtle" },
];

export default function AdminPage() {
  const { user, token, loading } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!token) return;
    setRefreshing(true);
    try {
      const s = await api.adminStats(token);
      setStats(s);
      setErr(null);
    } catch (e: any) {
      setErr(e?.detail ?? "forbidden");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (token) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (loading) return <div className="card h-40 animate-pulse" />;

  if (!user || !token) {
    return (
      <div className="card p-10 text-center space-y-4">
        <LockKeyhole className="mx-auto h-8 w-8 text-accent-glow" />
        <h2 className="text-2xl font-semibold">Admin area закрыта</h2>
        <Link href="/auth" className="btn-primary inline-flex">
          <LogIn className="h-4 w-4" /> Войти
        </Link>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="card p-10 text-center space-y-3">
        <Crown className="mx-auto h-8 w-8 text-warning" />
        <h2 className="text-2xl font-semibold">403 · Forbidden</h2>
        <p className="text-text-secondary">
          Ваша роль — <span className="chip">{user.role}</span>. Нужен{" "}
          <span className="chip">admin</span>. Именно это возвращает
          <span className="font-mono text-sm mx-1">require_roles("admin")</span>
          из задания 7.1.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="badge">
            <Crown className="h-3 w-3 text-warning" />
            Задание 7.1 · Admin only
          </span>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight gradient-text">
            Admin console
          </h1>
          <p className="mt-1 text-text-secondary">
            Сводная статистика по пользователям и todos. Только для role=admin.
          </p>
        </div>
        <button
          onClick={load}
          disabled={refreshing}
          className="btn-ghost"
        >
          <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Обновить
        </button>
      </header>

      {err ? (
        <div className="card p-6 text-danger">Ошибка: {err}</div>
      ) : !stats ? (
        <div className="card h-40 animate-pulse" />
      ) : (
        <>
          <section className="grid gap-3 md:grid-cols-3">
            <MetricCard label="Пользователей" value={stats.total_users} />
            <MetricCard label="Todos" value={stats.total_todos} />
            <MetricCard
              label="Текущий admin"
              value={stats.admin}
              mono
            />
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-text-secondary" />
              <h2 className="font-medium">Распределение ролей</h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {ROLES.map(({ key, color }, i) => {
                const count = stats.users_by_role[key] ?? 0;
                const ratio = stats.total_users
                  ? Math.round((count / stats.total_users) * 100)
                  : 0;
                return (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`card relative overflow-hidden p-5 bg-gradient-to-br ${color}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm uppercase">{key}</span>
                      <span className="chip">{ratio}%</span>
                    </div>
                    <div className="mt-3 text-3xl font-semibold tabular-nums">
                      {count}
                    </div>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/5">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${ratio}%` }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className="h-full bg-gradient-to-r from-accent to-sky-400"
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>

          <section className="card p-5 space-y-3">
            <h3 className="font-medium">Доступные admin-endpoint'ы</h3>
            <ul className="space-y-2 text-sm">
              <EndpointRow method="GET" path="/admin/stats" desc="эта страница" />
              <EndpointRow
                method="DELETE"
                path="/admin/users/{id}"
                desc="удалить пользователя (кроме себя)"
              />
              <EndpointRow
                method="GET"
                path="/user/area"
                desc="доступно admin + user"
              />
              <EndpointRow
                method="GET"
                path="/guest/area"
                desc="доступно всем авторизованным"
              />
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="card p-5">
      <div className="label">{label}</div>
      <div
        className={
          "mt-2 text-3xl font-semibold tabular-nums " +
          (mono ? "font-mono text-xl text-accent-glow" : "")
        }
      >
        {value}
      </div>
    </div>
  );
}

function EndpointRow({
  method,
  path,
  desc,
}: {
  method: string;
  path: string;
  desc: string;
}) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-stroke-subtle bg-bg-sunken/50 px-3 py-2">
      <span className="chip font-mono">{method}</span>
      <span className="font-mono text-sm">{path}</span>
      <span className="ml-auto text-text-secondary text-xs">{desc}</span>
    </li>
  );
}
