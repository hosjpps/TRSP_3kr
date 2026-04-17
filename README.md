# ТРСП · КР №3 — FastAPI Security Suite + Next.js UI

Единое приложение, покрывающее **все восемь заданий** из `задание.md`
(6.1 → 6.2 → 6.3 → 6.4 → 6.5 → 7.1 → 8.1 → 8.2).

- **Backend:** FastAPI + PassLib (bcrypt) + PyJWT + slowapi + SQLite (raw `sqlite3`).
- **Frontend:** Next.js 15 (App Router) + React 19 + Tailwind + Framer Motion.

```
кр3/
├── backend/
│   ├── main.py            # все роуты (6.1 … 8.2)
│   ├── database.py        # sqlite3 + init_db() (8.1)
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── app/               # landing · auth · dashboard · todos · admin
│   ├── components/
│   ├── lib/
│   └── package.json
└── README.md
```

---

## Что где реализовано

| ТЗ | Где в коде |
|---|---|
| **6.1** Basic-Auth `/login` с `WWW-Authenticate` | [backend/main.py](backend/main.py) → `auth_user`, `GET /auth/login-basic` |
| **6.2** bcrypt + `secrets.compare_digest` + модели `UserBase/User/UserInDB` | там же, `pwd_context`, `find_user_constant_time` |
| **6.3** DEV/PROD docs (Basic-auth на `/docs`, `/redoc` скрыт, PROD → 404) | `if MODE == "DEV": docs_guard, custom_openapi, custom_docs` |
| **6.4** JWT `/login` + `/protected_resource` | `create_access_token`, `current_user`, `POST /login`, `GET /protected_resource` |
| **6.5** `/register` + rate-limit (1/мин и 5/мин) + ошибки 409/404/401/429 | `@limiter.limit(...)`, `POST /register`, `POST /login` |
| **7.1** RBAC admin/user/guest + эндпоинты на роль | `require_roles(*roles)`, `/admin/*`, `/user/area`, `/guest/area` |
| **8.1** SQLite `users(id, username, password)` | [backend/database.py](backend/database.py) — `CREATE TABLE IF NOT EXISTS users` |
| **8.2** CRUD `/todos` | `POST/GET/PUT/DELETE /todos`, `Todo*` pydantic-модели |

---

## Запуск

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # отредактируйте при желании
python database.py              # создаст app.db (если ещё нет)
uvicorn main:app --reload --port 8000
```

Проверка:
- http://localhost:8000/health — должен вернуть `{"status":"ok","mode":"DEV",…}`
- http://localhost:8000/docs — Swagger под Basic-Auth (`admin / supersecret` по умолчанию)
- Поменяйте в `.env` `MODE=PROD` — `/docs`, `/redoc`, `/openapi.json` вернут 404.

### 2. Frontend

```bash
cd frontend
cp .env.local.example .env.local   # по желанию сменить URL бэка
npm install                        # или pnpm install / yarn
npm run dev
```

Откройте http://localhost:3000.

---

## Быстрая проверка через curl

```bash
# 6.5 — регистрация
curl -X POST http://localhost:8000/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"alice","password":"qwerty123","role":"user"}'

# 6.4/6.5 — JWT login
curl -X POST http://localhost:8000/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"alice","password":"qwerty123"}'

# 6.1/6.2 — Basic-Auth
curl -u alice:qwerty123 http://localhost:8000/auth/login-basic

# 6.4 — protected
TOKEN=<paste_jwt>
curl http://localhost:8000/protected_resource -H "Authorization: Bearer $TOKEN"

# 7.1 — admin only
curl http://localhost:8000/admin/stats -H "Authorization: Bearer $TOKEN"  # 403 если role != admin

# 8.2 — CRUD
curl -X POST http://localhost:8000/todos \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Buy groceries","description":"Milk, eggs, bread"}'
```

---

## Примечания по безопасности

- Пароли хранятся **только как bcrypt-хеш** (PassLib).
- При поиске пользователя по логину применяется `secrets.compare_digest()` — защита от timing-атак (6.2, 6.5).
- JWT `HS256`, срок действия 60 мин, секрет читается из `JWT_SECRET` (иначе генерируется случайный на запуск).
- `WWW-Authenticate: Basic` возвращается вместе с 401 — чтобы браузер снова показал форму (6.1).
- Rate-limit через `slowapi` + кастомный `429 Too Many Requests` (6.5).
- Для продакшена:
  - Поменять `JWT_SECRET` на длинную случайную строку.
  - Поднять HTTPS.
  - Заменить `allow_origins=["*"]` на явный whitelist.
