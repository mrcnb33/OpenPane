<div align="center">

# `</>` OpenPane

**Instant, login-free real-time collaborative code editor — create a room, share the URL, and code together.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-openpane.onrender.com-10b981?style=for-the-badge&logo=render&logoColor=white)](https://openpane.onrender.com/)

[![Deploy Status](https://img.shields.io/badge/Status-Live-10b981.svg)](https://openpane.onrender.com/)
[![Release](https://img.shields.io/badge/Release-v1.0.1-6366f1.svg)](https://github.com/mrcnb33/OpenPane/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-818cf8.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-34d399.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-38bdf8.svg?logo=react&logoColor=white)](https://react.dev/)
[![Monaco Editor](https://img.shields.io/badge/Editor-Monaco-6366f1.svg)](https://microsoft.github.io/monaco-editor/)
[![Socket.IO](https://img.shields.io/badge/Realtime-Socket.IO-0f172a.svg?logo=socket.io)](https://socket.io/)

<br />

<a href="https://render.com/deploy?repo=https://github.com/mrcnb33/OpenPane">
  <img src="https://render.com/images/deploy-to-render-button.svg" alt="Deploy to Render" />
</a>

</div>

---

## ✨ Why OpenPane?

Most collaborative editors force sign-ups, email verification, and database setup before you can write a single line of code. **OpenPane** strips away all friction:

- **Zero Auth / Instant URL Sharing** — Open the app, click **Create Room**, and send the URL to your partner.
- **Real-Time Multi-File Workspace** — Create multiple tabs, import local files (`📂 Open`), edit simultaneously, download individual files, or export the whole room as a `.zip`.
- **Optimized Live Partner Cursors & Follow Mode** — Throttled (80ms) `volatile` Socket.IO cursor sync with zero-re-render Monaco decorations, color-coded name tags, and 1-click **Follow Mode (`👁️`)**.
- **Auto-Detect Language Mode** — Automatically detects **JavaScript, Python, Java, C++, HTML, and CSS** as you type (with manual override like VS Code).
- **Live Web Preview** — Split-pane sandboxed `<iframe>` combining your HTML, CSS, and JS tabs in real time.
- **Built-in Room Chat** — Lightweight Socket.IO chat sidebar with unread message badges.
- **Undo & Revert** — Quick toolbar **Undo** and **Revert** to restore a file back to its initial state.
- **Toggleable Local AI Assistant & Agent** — Turn AI **ON / OFF** anytime. Includes an instant offline **Built-in Lite** engine plus support for **9 free open-weight Ollama coding models** (`Qwen 2.5 Coder`, `DeepSeek Coder`, `IBM Granite`, `StarCoder2`).
- **Opt-In VS Code–Style Extensions** — Zero bloat pre-installed; install verified extensions on demand (**CodeRabbit AI Review**, **Prettier**, **ESLint**, **Snippets Pack**).

---

## 🏗️ Architecture

```mermaid
flowchart LR
    A[Partner A Browser\nReact + Monaco] <-->|Socket.IO\nFiles / Cursors / Chat| S[OpenPane Server\nExpress + Socket.IO]
    B[Partner B Browser\nReact + Monaco] <-->|Socket.IO\nFiles / Cursors / Chat| S
    S -->|POST /api/run| R[Local Code Runner\nNode / Python / Java / C++]
    S -->|POST /api/ai/*| AI[Built-in Lite OR\nLocal Ollama Models]
    S -->|Production Static| D[client/dist]
```

---

## 📁 Project Structure

```text
OpenPane/
├── .github/
│   ├── ISSUE_TEMPLATE/        # Bug & feature templates
│   └── workflows/ci.yml       # Automated build & syntax CI
├── client/                    # React + Vite + Monaco frontend
│   └── src/
│       ├── components/
│       │   ├── Dashboard.jsx
│       │   ├── CodeEditor.jsx
│       │   ├── ExtensionsDrawer.jsx
│       │   └── RoomChatDrawer.jsx
│       └── utils/
│           └── zipExport.js   # Zero-dependency ZIP archive generator
├── server/                    # Express + Socket.IO + Runner + AI API
│   ├── index.js
│   └── ai.js
├── Dockerfile                 # Multi-stage container build
├── render.yaml                # Render Blueprint (Free tier + auto-deploy)
├── vercel.json                # Optional static client config
└── package.json               # Unified build & start scripts
```

---

## 🚀 Quick Start (Local)

### 1. Clone & Build
```bash
git clone https://github.com/mrcnb33/OpenPane.git
cd OpenPane
npm run build
```

### 2. Run in Unified Production Mode (Single Port `5000`)
```bash
npm start
```
Open **http://localhost:5000** — Express serves both the built frontend and Socket.IO WebSockets from one origin.

### 3. Run in Development Mode (Hot Reload)
```bash
# Terminal 1 — Backend
npm run dev --prefix server

# Terminal 2 — Frontend
npm run dev --prefix client
```

---

## ☁️ Live Deployment, Version Control & Rollbacks

**Live Production Instance:** https://openpane.onrender.com/ *(hosted on Render Free Tier — first request after ~15 min idle may take ~30–50s to wake)*

OpenPane is deployed via [`render.yaml`](render.yaml) on **Render** (which natively supports persistent **WebSockets / Socket.IO**, unlike static/serverless hosts):

1. Click the **Deploy to Render** button at the top of this README (or connect `mrcnb33/OpenPane` in [Render Dashboard](https://dashboard.render.com/) as a **Blueprint**).
2. Render automatically runs `npm run build` and `npm start` and exposes `/api/health` for zero-downtime health checks.
3. **Updates & Rollbacks:**
   - Every `git push` to `main` triggers an automatic deploy.
   - To **rollback** anytime, open your service's **Deploys** tab in Render and click **Rollback to this deploy**, or revert via Git tags:
     ```bash
     git tag -a v1.0.1 -m "Release v1.0.1"
     git push origin v1.0.1
     ```

> **Alternative:** A multi-stage [`Dockerfile`](Dockerfile) is also included for Fly.io, Koyeb, Railway, or self-hosting.

---

## 🤖 Supported Free Local AI Models

| Model | Size | Strength |
| :--- | :--- | :--- |
| `built-in-lite` | `0 MB` | Instant offline pattern autocomplete & starter generation |
| `qwen2.5-coder:0.5b` | `~398 MB` | Ultra-light Fill-in-the-Middle autocomplete on CPU |
| `qwen2.5-coder:1.5b` | `~986 MB` | Fast local autocomplete & lightweight agent |
| `qwen2.5-coder:3b` | `~1.9 GB` | Balanced multi-language generation |
| `qwen2.5-coder:7b` | `~4.7 GB` | High-accuracy local coding |
| `deepseek-coder:1.3b` | `~776 MB` | Fast lightweight DeepSeek coding |
| `deepseek-coder:6.7b` | `~3.8 GB` | Strong structural code reasoning |
| `granite4:1b` | `~700 MB` | Hybrid low-RAM architecture (Apache 2.0) |
| `granite-code:3b` | `~2.0 GB` | 128K context code fixing (Apache 2.0) |
| `starcoder2:3b` | `~1.7 GB` | Permissively licensed fast coding (OpenRAIL-M) |

To use Ollama models locally, install [Ollama](https://ollama.com/) and pull any model, for example:
```bash
ollama pull qwen2.5-coder:1.5b
```

---

## 🧩 Opt-In Extensions

Extensions are **not** pre-installed. Open **`🧩 Extensions`** in the editor toolbar to download/enable only what you want:

- **CodeRabbit AI Review** (`CodeRabbit ✓`) — On-demand bug, security, and quality review.
- **Prettier - Code Formatter** (`Prettier ✓`) — One-click document formatting.
- **ESLint / Static Linter** (`Microsoft ✓`) — Live warning/error squiggles in Monaco.
- **VS Code Snippets Pack** (`OpenPane ✓`) — Quick `clg`, `tryc`, and `pymain` snippets.

---

## 📄 License

Distributed under the [MIT License](LICENSE).
