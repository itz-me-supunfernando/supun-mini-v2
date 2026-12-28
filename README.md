# ⚡ Supun-Mini-V2

> **Ultra-Fast, Multi-Session WhatsApp Bot Base** powered by [`supunfernando-bail`](https://www.npmjs.com/package/supunfernando-bail), **Fastify**, and **Node.js (ESM)**.  
> Free & open-source — built for speed, low memory footprint, and effortless scaling.

---

## ✨ Key Features

- **🔀 True Multi-Session Engine** — Run, manage, and auto-restore multiple WhatsApp accounts concurrently (`sessions/<id>`).
- **📱 Dual Auth Support** — Connect via **Pairing Code (Phone Number)** or **QR Code** from either the Web Panel or Terminal CLI.
- **⚡ Full-Speed Architecture**:
  - **Fastify + Server-Sent Events (SSE)** for instant real-time dashboard updates with zero polling overhead.
  - **In-Memory TTL Group Cache** (`cachedGroupMetadata`) & bounded message retry cache (`getMessage`).
  - **O(1) `Map`-Based Command Dispatch** — no slow regex loops on incoming messages.
  - **Minimal I/O** — `syncFullHistory: false` and silent internal Baileys logger.
- **🔌 Hot-Reload Plugin System** — Drop or edit `.js` files in `plugins/` and they reload automatically without disconnecting active sessions.
- **🖥️ Built-in Web Panel & CLI** — Manage sessions, scan QRs, copy pairing codes, and test messages from `http://localhost:3000` or directly in your terminal.

---

## 📁 Project Structure

```text
supun-mini-v2/
├── plugins/               # Hot-reloadable bot commands
│   ├── ping.js            # Speed, RAM & uptime check
│   ├── menu.js            # Dynamic categorized command menu
│   └── session.js         # Session status & plugin reload (owner)
├── public/
│   └── index.html         # Real-time dark-mode Web Dashboard
├── src/
│   ├── cli/interactive.js # Terminal CLI (list, new, del, reload, stats)
│   ├── core/
│   │   ├── MessageHandler.js
│   │   └── SessionManager.js
│   ├── plugins/loader.js  # fs.watch ESM hot-reloader
│   ├── server/api.js      # Fastify REST API + SSE stream
│   ├── utils/logger.js    # Pino logger
│   ├── config.js          # Environment & performance config
│   └── index.js           # Entry point & graceful shutdown
├── .env.example
└── package.json
```

---

## 🚀 Quick Start

### 1. Clone & Install
```bash
git clone https://github.com/itz-me-supunfernando/supun-mini-v2.git
cd supun-mini-v2
cp .env.example .env
pnpm install
```
*(You can also use `npm install` if you prefer `npm`.)*

### 2. Configure `.env`
Edit `.env` to set your bot name, prefix, port, and owner numbers:
```env
PORT=3000
PREFIX=.
BOT_NAME=Supun-Mini-V2
OWNER_NUMBERS=94700000000
```

### 3. Run the Bot
```bash
pnpm start
```
Then open **`http://localhost:3000`** in your browser to connect your first WhatsApp session via **Pairing Code** or **QR Code**.

---

## 💻 Terminal CLI Commands

While the bot is running, you can manage sessions directly from the terminal:

| Command | Description |
| :--- | :--- |
| `list` | List all sessions & statuses |
| `new <id> [phone]` | Start a QR session, or Pairing Code session if phone is provided |
| `del <id>` | Stop and delete a session |
| `reload` | Hot-reload all plugins |
| `stats` | Show uptime, RAM usage & total messages |
| `exit` | Gracefully shut down all sessions |

---

## 🌐 HTTP REST API

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/sessions` | List all sessions |
| `POST` | `/api/sessions` | Create/start a session (`{ sessionId, method, phoneNumber }`) |
| `POST` | `/api/sessions/:id/restart` | Restart a session |
| `DELETE` | `/api/sessions/:id` | Stop & delete session auth |
| `POST` | `/api/sessions/:id/send` | Send a text message (`{ to, text }`) |
| `GET` | `/api/plugins` | List loaded plugins |
| `POST` | `/api/plugins/reload` | Reload plugins |
| `GET` | `/api/stats` | System & message statistics |
| `GET` | `/api/events` | Server-Sent Events (SSE) real-time stream |

---

## 🧩 Writing a Plugin (Supun-MD v5 `cmd` Style)

Create a new file in `plugins/hello.js`:

```js
import { cmd } from '../src/command.js';

cmd(
  {
    pattern: 'hello',
    alias: ['hi'],
    desc: 'Say hello',
    category: 'main',
    react: '👋',
    filename: import.meta.url,
  },
  async (conn, mek, m, { from, pushname, reply, sessionId }) => {
    await reply(`Hello *${pushname}* from session *${sessionId}*!`);
  }
);
```
Save the file — it will hot-reload automatically!

---

## 📄 License

Free to use, modify, and share. Built with ❤️ using [`supunfernando-bail`](https://www.npmjs.com/package/supunfernando-bail).
