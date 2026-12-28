# ⚡ Supun-Mini-V2 (Supun-MD v5 Multi-Session)

> **Supun-MD v5 style, Ultra-Fast Multi-Session WhatsApp Bot Base** powered by [`supunfernando-bail`](https://www.npmjs.com/package/supunfernando-bail), **Fastify**, and **Node.js (ESM)**.  
> Free & open-source — built for speed, low memory footprint, and full compatibility with Supun-MD v5 `cmd()` plugins.

---

## ✨ Key Features

- **🧩 Supun-MD v5 Architecture** — Root `index.js`, `config.js`, `command.js`, `lib/msg.js` (`sms(conn, mek)`), and `lib/functions.js`.
- **🔀 True Multi-Session Engine** — Run, manage, and auto-restore multiple WhatsApp accounts concurrently (`sessions/<id>`).
- **📱 Dual Auth Support** — Connect via **Pairing Code (Phone Number)** or **QR Code** from either the Web Panel or Terminal CLI.
- **⚡ Full-Speed Tuning**:
  - **Fastify + Server-Sent Events (SSE)** for instant real-time dashboard updates with zero polling overhead.
  - **In-Memory TTL Group Cache** (`cachedGroupMetadata`) & bounded message retry cache (`getMessage`).
  - **O(1) `Map`-Based Command Dispatch** — no slow regex loops on incoming messages.
  - **Minimal I/O** — `syncFullHistory: false` and silent internal Baileys logger.
- **🔌 Hot-Reload Plugin System** — Drop or edit `.js` files in `plugins/` and they reload automatically without disconnecting active sessions.

---

## 📁 Project Structure

```text
supun-mini-v2/
├── index.js               # Entry point & graceful shutdown
├── config.js              # Supun-MD v5 bot & performance config
├── command.js             # cmd() & commands registry
├── lib/
│   ├── msg.js             # sms(conn, mek) message serializer
│   ├── functions.js       # Supun-MD v5 helpers (runtime, getBuffer, getGroupAdmins, etc.)
│   ├── sessionManager.js  # Multi-session Baileys engine
│   ├── messageHandler.js  # O(1) command & listener dispatcher
│   ├── pluginLoader.js    # fs.watch ESM hot-reloader
│   ├── server.js          # Fastify REST API + SSE stream
│   ├── cli.js             # Interactive terminal CLI
│   └── logger.js          # Pino logger
├── plugins/               # Hot-reloadable cmd() plugins
│   ├── alive.js
│   ├── menu.js
│   ├── ping.js
│   ├── session.js
│   └── system.js
├── public/
│   └── index.html         # Real-time dark-mode Web Dashboard
├── .env.example
└── package.json
```

---

## 🚀 Quick Start

```bash
git clone https://github.com/itz-me-supunfernando/supun-mini-v2.git
cd supun-mini-v2
cp .env.example .env
pnpm install
pnpm start
```

Open **`http://localhost:3000`** in your browser to connect your WhatsApp sessions via **Pairing Code** or **QR Code**.

---

## 🧩 Writing a Plugin (Supun-MD v5 `cmd` Style)

Create a new file in `plugins/hello.js`:

```js
import { cmd } from '../command.js';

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
