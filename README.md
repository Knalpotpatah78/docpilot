# DocPilot AI

DocPilot AI analyzes a repository (ZIP upload or GitHub URL) and generates documentation, a repository health score, and feature documentation in a single Workspace.

Project structure:

```text
docpilot-ai/
├── backend/     # Express + TypeScript API (port 5000)
└── frontend/    # Next.js UI (port 3000)
```

---

## Prerequisites

Make sure these are installed on your machine:

| Tool | Recommended version | Notes |
|------|---------------------|-------|
| **Node.js** | 20 LTS or newer | Required for frontend and backend |
| **npm** | Bundled with Node.js | Installs dependencies |
| **Git** | Latest | Clone from GitHub |
| **Ollama** *(optional, recommended)* | Latest | Local AI without cloud quota |
| **AI API key** *(optional)* | OpenAI / OpenRouter / Gemini | Alternative if you are not using Ollama |

Check versions:

```bash
node -v
npm -v
git --version
```

---

## 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd docpilot-ai
```

---

## 2. Backend setup

### 2.1 Install dependencies

```bash
cd backend
npm install
```

### 2.2 Create the environment file

Copy the template below into `backend/.env` (this file is not committed to Git).  
You can also copy from `backend/.env.example` if available:

```env
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:3000,http://localhost:3001

# Primary AI provider: openai | openrouter | gemini | ollama
AI_PROVIDER=ollama

OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

OPENROUTER_API_KEY=
OPENROUTER_MODEL=openai/gpt-4o-mini

GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b

UPLOAD_DIR=uploads
TEMP_DIR=tmp
GENERATED_DIR=generated
MAX_UPLOAD_SIZE_MB=50
ALLOW_LOCAL_PATH_ENDPOINTS=true
```

### 2.3 Choose an AI provider

Configure **at least one** working provider.

#### Option A — Ollama (local, free)

1. Install Ollama: https://ollama.com
2. Pull the default model:

```bash
ollama pull qwen2.5:3b
```

3. Make sure Ollama is running, then set in `.env`:

```env
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b
```

#### Option B — OpenAI / OpenRouter / Gemini

Add the matching API key and set `AI_PROVIDER`:

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

or

```env
AI_PROVIDER=openrouter
OPENROUTER_API_KEY=sk-or-...
```

or

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=...
```

> The backend includes automatic provider fallback. If the primary provider fails (quota/timeout), it tries other configured providers that have keys set.

### 2.4 Start the backend

```bash
cd backend
npm run dev
```

You should see a log similar to:

```text
Server running in development mode on port 5000
```

Health check:

```bash
curl http://localhost:5000/health
```

Expected response: `{"status":"ok"}`

---

## 3. Frontend setup

Open a new terminal (keep the backend running).

### 3.1 Install dependencies

```bash
cd frontend
npm install
```

### 3.2 Create the environment file

Create `frontend/.env.local`:

```env
# Backend API base URL (no trailing slash)
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
```

A sample file is also available at `frontend/.env.example`.

### 3.3 Start the frontend

```bash
cd frontend
npm run dev
```

Open in your browser:

- Frontend: http://localhost:3000
- Backend: http://localhost:5000

---

## Quick start (after clone)

```bash
# Terminal 1 — Backend
cd backend
npm install
# create .env (see template above)
npm run dev

# Terminal 2 — Frontend
cd frontend
npm install
# create .env.local
npm run dev
```

If you use Ollama:

```bash
ollama pull qwen2.5:3b
# make sure the Ollama app / service is running
```

---

## How to use the app

1. Open http://localhost:3000 (**Workspace**).
2. Upload a project **ZIP** (max 50 MB) **or** paste a public GitHub repository URL.
3. Click **Analyze project**.
4. Wait for AI processing (local Ollama may take several minutes).
5. Results appear on one page with tabs:
   - **README**
   - **Repository Health**
   - **Features**
   - **Documents**

---

## Available scripts

### Backend (`backend/`)

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server (hot reload) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the production build |
| `npm run typecheck` | Type-check without building |
| `npm test` | Run unit tests |

### Frontend (`frontend/`)

| Command | Description |
|---------|-------------|
| `npm run dev` | Next.js development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |

---

## Main API endpoints

Base URL: `http://localhost:5000`

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/upload` | Upload ZIP / download GitHub repository |
| `POST` | `/api/analyze` | Generate documentation (`{ uploadId }`) |
| `POST` | `/api/repository-health` | Repository health score (`{ uploadId }`) |
| `POST` | `/api/documentation/features` | Feature documentation (`{ uploadId }`) |

---

## Troubleshooting

### Frontend cannot reach the backend

- Make sure the backend is running on port **5000**.
- Check `NEXT_PUBLIC_API_BASE_URL=http://localhost:5000` in `frontend/.env.local`.
- Restart `npm run dev` for the frontend after changing env values.
- Ensure `CORS_ORIGIN` in the backend includes `http://localhost:3000`.

### Timeout while analyzing

- Expected with Ollama + larger repositories (can take 2–10 minutes).
- Confirm Ollama is running: `ollama list`
- Confirm the model exists: `ollama pull qwen2.5:3b`
- Try a smaller ZIP first.

### `All configured AI providers failed`

- No provider is ready (empty API keys / Ollama stopped / model not pulled).
- Configure at least one API key **or** run Ollama with a pulled model.

### Port already in use

- Backend default: `5000` → change `PORT` in `backend/.env`
- Frontend default: `3000` → run `npm run dev -- -p 3001`, then update `CORS_ORIGIN`

### `.env` files are missing after pull

This is intentional for security. After `git pull`, each developer must create their own `.env` / `.env.local` locally.

---

## Security notes

- **Do not commit** `backend/.env` or `frontend/.env.local` (they may contain API keys).
- Do not share API keys in chat, issues, or pull requests.
- Folders `uploads/`, `tmp/`, and `generated/` are created automatically at runtime.

---

## Production (optional)

```bash
# Backend
cd backend
npm run build
npm start

# Frontend
cd frontend
npm run build
npm start
```

Make sure production environment variables point to the correct API URL (not `localhost` if services are deployed separately).
