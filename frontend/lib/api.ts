export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Role = "admin" | "user" | "guest";

export interface UserPublic {
  id: number;
  username: string;
  role: Role;
}

export interface Todo {
  id: number;
  title: string;
  description: string;
  completed: boolean;
  owner_id: number;
}

export interface ApiError {
  status: number;
  detail: string;
}

async function request<T>(
  path: string,
  init: RequestInit & { token?: string; basic?: { user: string; pass: string } } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (init.token) {
    headers.set("Authorization", `Bearer ${init.token}`);
  }
  if (init.basic) {
    const encoded = btoa(`${init.basic.user}:${init.basic.pass}`);
    headers.set("Authorization", `Basic ${encoded}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const text = await res.text();
  const data = text ? safeJson(text) : null;

  if (!res.ok) {
    const detail =
      (data && (data.detail || data.message)) || `Request failed (${res.status})`;
    const err: ApiError = { status: res.status, detail: String(detail) };
    throw err;
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const api = {
  register: (username: string, password: string, role: Role) =>
    request<{ message: string; username: string; role: Role }>("/register", {
      method: "POST",
      body: JSON.stringify({ username, password, role }),
    }),

  login: (username: string, password: string) =>
    request<{ access_token: string; token_type: string }>("/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  loginBasic: (username: string, password: string) =>
    request<{ message: string; secret: string }>("/auth/login-basic", {
      basic: { user: username, pass: password },
    }),

  me: (token: string) => request<UserPublic>("/me", { token }),

  protectedResource: (token: string) =>
    request<{ message: string; user: UserPublic }>("/protected_resource", {
      token,
    }),

  adminStats: (token: string) =>
    request<{
      admin: string;
      total_users: number;
      total_todos: number;
      users_by_role: Record<string, number>;
    }>("/admin/stats", { token }),

  adminDeleteUser: (token: string, userId: number) =>
    request<{ message: string }>(`/admin/users/${userId}`, {
      method: "DELETE",
      token,
    }),

  userArea: (token: string) =>
    request<{ message: string }>("/user/area", { token }),

  guestArea: (token: string) =>
    request<{ message: string }>("/guest/area", { token }),

  listTodos: (token: string) => request<Todo[]>("/todos", { token }),

  createTodo: (token: string, title: string, description: string) =>
    request<Todo>("/todos", {
      method: "POST",
      body: JSON.stringify({ title, description }),
      token,
    }),

  updateTodo: (
    token: string,
    id: number,
    title: string,
    description: string,
    completed: boolean,
  ) =>
    request<Todo>(`/todos/${id}`, {
      method: "PUT",
      body: JSON.stringify({ title, description, completed }),
      token,
    }),

  deleteTodo: (token: string, id: number) =>
    request<{ message: string }>(`/todos/${id}`, {
      method: "DELETE",
      token,
    }),

  health: () =>
    request<{ status: string; mode: string; docs_enabled: boolean; time: string }>(
      "/health",
    ),
};
