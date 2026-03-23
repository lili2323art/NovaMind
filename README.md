<div align="center">

# 🤖 NovaMind

**Your personal AI Agent with cloud memory**

*Customize your AI · Remember everything · Switch models freely*

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs)](https://nodejs.org)
[![Qiniu Cloud](https://img.shields.io/badge/Qiniu-Kodo%20%2B%20AI-0D6EFD)](https://qiniu.com)

</div>

---

## ✨ Features

- **🎭 Fully Customizable Agent** — Set your agent's name, avatar, personality tone, and expertise tags
- **🧠 Cloud Long-term Memory** — Conversations and configurations are persisted to Qiniu Cloud Kodo, surviving restarts
- **💬 Multi-session Management** — Create, switch, and delete chat sessions like a real chat app
- **⚡ Multi-model Support** — Switch between DeepSeek V3/R1, Kimi K2, Qwen3 235B, Doubao and more
- **📚 Knowledge Base** — Upload documents (PDF, TXT, MD, DOCX) to enhance your agent's context
- **🚀 One-click Launch** — Double-click `启动.command` to start everything, browser opens automatically

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| AI Inference | Qiniu QNAIGC (DeepSeek, Kimi, Qwen, Doubao) |
| Cloud Storage | Qiniu Cloud Kodo (memory + knowledge base) |

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org) v18+
- Qiniu Cloud account ([free tier available](https://portal.qiniu.com))

### Setup

```bash
# 1. Clone the repo
git clone https://github.com/lili2323art/NovaMind.git
cd NovaMind

# 2. Configure environment
cp server/.env.example server/.env
# Edit server/.env with your Qiniu credentials

# 3. Install dependencies
npm install
cd server && npm install && cd ..

# 4. Build frontend
npm run build

# 5. Start the server
cd server && node src/index.js
```

Then open **http://localhost:3001** in your browser.

### macOS One-click Launch

```bash
chmod +x 启动.command
# Then double-click 启动.command in Finder
```

---

## Configuration

Copy `server/.env.example` to `server/.env` and fill in your credentials:

```env
QINIU_ACCESS_KEY=your_access_key
QINIU_SECRET_KEY=your_secret_key
QINIU_BUCKET=your_bucket_name
QINIU_DOMAIN=your_domain.clouddn.com
QINIU_AI_API_KEY=sk-your_api_key
QINIU_AI_BASE_URL=https://api.qnaigc.com/v1
QINIU_AI_MODEL=deepseek-v3
```

Get your Qiniu credentials at [portal.qiniu.com](https://portal.qiniu.com/user/key)

---

## Project Structure

```
NovaMind/
├── src/                    # Frontend (React + TypeScript)
│   └── components/
│       └── ChatInterface.tsx
├── server/                 # Backend (Express)
│   ├── src/
│   │   ├── index.js        # API server
│   │   └── utils/
│   │       ├── ai.js       # AI inference
│   │       ├── qiniu.js    # File upload
│   │       └── memory.js   # Cloud memory (Kodo)
│   └── .env.example
├── 启动.command            # macOS one-click launcher
└── dist/                   # Built frontend (auto-generated)
```

---

## Supported AI Models

| Model | Strengths |
|-------|-----------|
| DeepSeek V3 | Balanced, great for daily use |
| DeepSeek R1 | Strong reasoning with chain-of-thought |
| Kimi K2 | Excellent long-context understanding |
| Qwen3 235B | Best Chinese language model |
| Doubao Thinking | Strong logical reasoning |

---

## License

MIT
