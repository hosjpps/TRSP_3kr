"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Database,
  FileLock2,
  Gauge,
  KeyRound,
  ListChecks,
  ShieldCheck,
  Sparkles,
  UserCog,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, API_URL } from "@/lib/api";
import { cn } from "@/lib/cn";

const TASKS = [
  {
    id: "6.1",
    title: "Basic Auth",
    body: "GET /auth/login-basic под HTTPBasic с заголовком WWW-Authenticate.",
    icon: FileLock2,
  },
  {
    id: "6.2",
    title: "Хеширование + secrets",
    body: "PassLib bcrypt + secrets.compare_digest для защиты от timing-атак.",
    icon: ShieldCheck,
  },
  {
    id: "6.3",
    title: "DEV/PROD docs",
    body: "В DEV /docs под Basic-Auth, /redoc скрыт. В PROD — всё 404.",
    icon: KeyRound,
  },
  {
    id: "6.4",
    title: "JWT login",
    body: "POST /login → JWT с exp; GET /protected_resource требует Bearer.",
    icon: KeyRound,
  },
  {
    id: "6.5",
    title: "Register + Rate-limit",
    body: "slowapi: /register 1/мин, /login 5/мин. 429 Too Many Requests.",
    icon: Gauge,
  },
  {
    id: "7.1",
    title: "RBAC",
    body: "Роли admin / user / guest. Зависимость require_roles(...).",
    icon: UserCog,
  },
  {
    id: "8.1",
    title: "SQLite users",
    body: "Таблица users(id, username, password) через raw sqlite3.",
    icon: Database,
  },
  {
    id: "8.2",
    title: "CRUD /todos",
    body: "POST / GET / PUT / DELETE с привязкой к владельцу.",
    icon: ListChecks,
  },
];

export default function Landing() {
  const [health, setHealth] = useState<{ mode: string; status: string } | null>(
    null,
  );
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setHealth(h);
        setApiReachable(true);
      })
      .catch(() => setApiReachable(false));
  }, []);

  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="pt-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="space-y-6"
        >
          <span className="badge">
            <Sparkles className="h-3 w-3 text-accent" />
            FastAPI Security Suite
          </span>
          <h1 className="text-5xl md:text-6xl font-semibold tracking-tight leading-[1.05] gradient-text max-w-3xl">
            Одна заявка.
            <br />
            Восемь заданий. Полный цикл безопасного API.
          </h1>
          <p className="max-w-2xl text-text-secondary text-lg leading-relaxed">
            Контрольная работа №3 по дисциплине «Технологии разработки
            серверной части приложений»: Basic-Auth, хеширование паролей, JWT,
            RBAC, rate-limit, SQLite CRUD и управление документацией — всё в
            одном живом приложении.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/auth" className="btn-primary">
              Попробовать <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/dashboard" className="btn-ghost">
              Открыть dashboard
            </Link>

            <div className="ml-2 flex items-center gap-2 text-xs text-text-tertiary font-mono">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  apiReachable === null && "bg-text-tertiary animate-pulse",
                  apiReachable === true && "bg-success",
                  apiReachable === false && "bg-danger",
                )}
              />
              API {API_URL.replace(/^https?:\/\//, "")}
              {health && (
                <span className="chip ml-1">
                  MODE · {health.mode}
                </span>
              )}
            </div>
          </div>
        </motion.div>
      </section>

      {/* Tasks grid */}
      <section className="space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-sm uppercase tracking-[0.18em] text-text-tertiary font-mono">
              Покрытые задания
            </h2>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              Каждая строка ТЗ реализована и доступна к проверке
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {TASKS.map((t, i) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i, duration: 0.45 }}
              className="card group relative overflow-hidden p-5"
            >
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative space-y-4">
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 border border-stroke-subtle">
                    <t.icon className="h-4 w-4 text-accent-glow" />
                  </span>
                  <span className="chip">{t.id}</span>
                </div>
                <div>
                  <div className="font-medium">{t.title}</div>
                  <p className="mt-1 text-sm text-text-secondary leading-relaxed">
                    {t.body}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Quick curl */}
      <section className="card p-6 md:p-8 space-y-5">
        <div className="flex items-center gap-2">
          <span className="chip">quick start</span>
          <h3 className="text-lg font-medium">Ручная проверка через curl</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <CurlBlock
            label="Register"
            cmd={`curl -X POST ${API_URL}/register \\
  -H "Content-Type: application/json" \\
  -d '{"username":"alice","password":"qwerty123","role":"user"}'`}
          />
          <CurlBlock
            label="Login → JWT"
            cmd={`curl -X POST ${API_URL}/login \\
  -H "Content-Type: application/json" \\
  -d '{"username":"alice","password":"qwerty123"}'`}
          />
          <CurlBlock
            label="Basic-Auth login"
            cmd={`curl -u alice:qwerty123 ${API_URL}/auth/login-basic`}
          />
          <CurlBlock
            label="Protected resource"
            cmd={`curl ${API_URL}/protected_resource \\
  -H "Authorization: Bearer <TOKEN>"`}
          />
        </div>
      </section>
    </div>
  );
}

function CurlBlock({ label, cmd }: { label: string; cmd: string }) {
  return (
    <div className="rounded-xl border border-stroke-subtle bg-bg-sunken/70 p-4">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        <button
          onClick={() => navigator.clipboard.writeText(cmd)}
          className="text-[11px] text-text-tertiary hover:text-text-primary transition"
        >
          copy
        </button>
      </div>
      <pre className="mt-2 whitespace-pre-wrap break-all font-mono text-[12px] leading-relaxed text-text-secondary">
        {cmd}
      </pre>
    </div>
  );
}
