"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CircleCheck,
  CircleDashed,
  LockKeyhole,
  LogIn,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type Todo } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/toast";

export default function TodosPage() {
  const { user, token, loading } = useAuth();
  const toast = useToast();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [fetching, setFetching] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<Todo | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setFetching(true);
    try {
      const list = await api.listTodos(token);
      setTodos(list);
    } catch (e: any) {
      toast.error("Не удалось получить todos", e?.detail);
    } finally {
      setFetching(false);
    }
  }, [token, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    try {
      const created = await api.createTodo(token, title, description);
      setTodos((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      toast.success("Добавлено", created.title);
    } catch (e: any) {
      toast.error("Не удалось создать", e?.detail);
    } finally {
      setSubmitting(false);
    }
  }

  async function onToggle(t: Todo) {
    if (!token) return;
    try {
      const updated = await api.updateTodo(
        token,
        t.id,
        t.title,
        t.description,
        !t.completed,
      );
      setTodos((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
    } catch (e: any) {
      toast.error("Не удалось обновить", e?.detail);
    }
  }

  async function onDelete(t: Todo) {
    if (!token) return;
    try {
      await api.deleteTodo(token, t.id);
      setTodos((prev) => prev.filter((x) => x.id !== t.id));
      toast.success("Удалено", t.title);
    } catch (e: any) {
      toast.error("Не удалось удалить", e?.detail);
    }
  }

  async function onSaveEdit() {
    if (!token || !editing) return;
    try {
      const upd = await api.updateTodo(
        token,
        editing.id,
        editing.title,
        editing.description,
        editing.completed,
      );
      setTodos((prev) => prev.map((x) => (x.id === upd.id ? upd : x)));
      setEditing(null);
      toast.success("Сохранено");
    } catch (e: any) {
      toast.error("Не удалось сохранить", e?.detail);
    }
  }

  if (loading) return <div className="card h-40 animate-pulse" />;

  if (!user || !token) {
    return (
      <div className="card p-10 text-center space-y-4">
        <LockKeyhole className="mx-auto h-8 w-8 text-accent-glow" />
        <h2 className="text-2xl font-semibold">Todos доступны после входа</h2>
        <Link href="/auth" className="btn-primary inline-flex">
          <LogIn className="h-4 w-4" /> Войти
        </Link>
      </div>
    );
  }

  const canWrite = user.role === "admin" || user.role === "user";
  const completedCount = todos.filter((t) => t.completed).length;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="badge">
            <CircleCheck className="h-3 w-3 text-accent" />
            Задание 8.2 · CRUD
          </span>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight gradient-text">
            Todos
          </h1>
          <p className="mt-1 text-text-secondary">
            {user.role === "admin"
              ? "Админский режим — видите все записи."
              : "Видите только свои todos (owner_id = id)."}
          </p>
        </div>
        <div className="flex gap-2">
          <Stat label="всего" value={todos.length} />
          <Stat label="done" value={completedCount} accent />
        </div>
      </header>

      {canWrite ? (
        <form
          onSubmit={onCreate}
          className="card p-5 grid gap-3 md:grid-cols-[1fr,1.4fr,auto] md:items-end"
        >
          <div>
            <label className="label">Title</label>
            <input
              className="input mt-1.5"
              placeholder="Купить молоко"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input mt-1.5"
              placeholder="…и хлеб"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
            />
          </div>
          <button
            className="btn-primary md:h-12"
            type="submit"
            disabled={submitting}
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Добавляю…" : "Добавить"}
          </button>
        </form>
      ) : (
        <div className="card p-4 text-sm text-text-secondary">
          Роль <span className="chip">{user.role}</span> — только просмотр.
        </div>
      )}

      <section>
        {fetching ? (
          <div className="grid gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card h-20 animate-pulse" />
            ))}
          </div>
        ) : todos.length === 0 ? (
          <div className="card p-10 text-center text-text-secondary">
            <CircleDashed className="mx-auto h-8 w-8 opacity-50" />
            <p className="mt-3">Пока пусто. Создайте первую задачу ↑</p>
          </div>
        ) : (
          <ul className="grid gap-2">
            <AnimatePresence initial={false}>
              {todos.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={cn(
                    "card group flex items-center gap-4 p-4 transition-colors",
                    t.completed && "bg-bg-raised/30",
                  )}
                >
                  <button
                    onClick={() => canWrite && onToggle(t)}
                    disabled={!canWrite}
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-all",
                      t.completed
                        ? "border-success bg-success/20 text-success"
                        : "border-stroke-muted text-transparent hover:border-accent",
                    )}
                    aria-label="toggle"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "truncate font-medium",
                        t.completed && "line-through text-text-secondary",
                      )}
                    >
                      {t.title}
                    </div>
                    {t.description && (
                      <div className="truncate text-sm text-text-secondary">
                        {t.description}
                      </div>
                    )}
                  </div>
                  <span className="chip">#{t.id}</span>
                  {user.role === "admin" && (
                    <span className="chip">owner · {t.owner_id}</span>
                  )}
                  {canWrite && (
                    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={() => setEditing(t)}
                        className="btn-ghost !py-1.5 !px-2"
                        aria-label="edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDelete(t)}
                        className="btn-ghost !py-1.5 !px-2 hover:!text-danger"
                        aria-label="delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setEditing(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="card w-full max-w-lg p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Изменить todo #{editing.id}</h3>
                <button
                  className="btn-ghost !py-1.5 !px-2"
                  onClick={() => setEditing(null)}
                  aria-label="close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="label">Title</label>
                  <input
                    className="input mt-1.5"
                    value={editing.title}
                    onChange={(e) =>
                      setEditing({ ...editing, title: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label">Description</label>
                  <textarea
                    className="input mt-1.5 min-h-[100px]"
                    value={editing.description}
                    onChange={(e) =>
                      setEditing({ ...editing, description: e.target.value })
                    }
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    checked={editing.completed}
                    onChange={(e) =>
                      setEditing({ ...editing, completed: e.target.checked })
                    }
                    className="h-4 w-4 accent-accent"
                  />
                  Выполнено
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  className="btn-ghost"
                  onClick={() => setEditing(null)}
                  type="button"
                >
                  Отмена
                </button>
                <button className="btn-primary" onClick={onSaveEdit}>
                  Сохранить
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "card px-4 py-2 min-w-[96px] text-center",
        accent && "border-accent/30",
      )}
    >
      <div className="text-xs text-text-tertiary uppercase tracking-wider">
        {label}
      </div>
      <div
        className={cn(
          "text-2xl font-semibold tabular-nums",
          accent && "text-accent-glow",
        )}
      >
        {value}
      </div>
    </div>
  );
}
