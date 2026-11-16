# ⚡ InstaShare

An ultra-lightweight, high-performance, cross-platform file, audio note, image, and text sharing app designed to work effortlessly between your phone and laptop over **Tailscale** and **Local Wi-Fi / Hotspot**.

Built with a minimalist, pure pitch-black OLED aesthetic and a chat-style chronological feed.

---

## ✨ Features

- **Bidirectional Drop & Transfer**: Share files of any size, images, clipboard text/links, and live voice notes between your devices.
- **WhatsApp-Style Chat Feed**: Chronological message layout with auto-scroll and subtle doodle wallpaper.
- **True Clipboard Image Copying**: Copying an image writes native binary bitmap data to your system clipboard (not a URL string).
- **Multi-Selection & Batch Deletion**: Long-press on mobile or right-click on desktop to select multiple items and delete them in a single tap.
- **Morphing Bottom Search Bar**: A fluid, animated search bar built directly into the bottom input capsule for effortless one-handed use.
- **Infinite Cursor Pagination**: SQLite index seeks (`created_at`) allow scaling to **1,000,000+ items** with sub-millisecond query latency and zero UI lag.
- **Tailscale & LAN Auto-Discovery**:
  - Works anywhere over **Tailscale** (even if your phone is on cellular 5G and laptop is on home Wi-Fi).
  - Works over direct local Wi-Fi or phone hotspot.
  - Generates instant QR codes to connect your phone in seconds.
- **PWA Installation**: Installable as a native standalone app on Android (Chrome WebAPK), iOS (Safari), and desktop without visiting an app store.
- **Real-Time Push Updates**: WebSockets automatically sync changes across all connected devices with zero page reloads.
- **Ultra-Low Resource Consumption**:
  - Streams large files directly to disk via Node pipelines without buffering into memory.
  - Built-in `node:sqlite` database with zero external native compilation dependencies.

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js**: v22.0.0 or later (uses native `node:sqlite`)
- **Tailscale** *(optional, for remote cross-network sharing)*

### 2. Installation
```bash
git clone https://github.com/Entropychaos880/instashare.git
cd instashare

# Install dependencies for server and client
npm install
npm --prefix client install

# Build frontend
npm run build:client
```

### 3. Run the App
```bash
# Start server
npm start

# Or run the startup script
./run.sh
```

The application will start on port `5050` (or the port defined in `PORT`).

---

## 📱 Pairing Your Phone

1. Open `http://localhost:5050` on your laptop.
2. Click **Connect** in the top bar to display the QR code.
3. Choose between:
   - **Tailscale**: Connects anywhere over your private mesh network.
   - **Local Wi-Fi**: Connects when devices share the same local network or hotspot.
4. Scan the QR code with your phone camera or browser.

### Using Tailscale HTTPS for Native App Installation
To install InstaShare as a standalone WebAPK on Android with HTTPS:
```bash
# Enable background HTTPS proxy on your Tailscale device
sudo tailscale serve --bg 5050
```
Then open your Tailscale MagicDNS address on your phone (`https://<your-device>.<your-tailnet>.ts.net`) and tap **Install App**.

---

## 🛠️ Architecture

- **Backend**: Node.js 22 + Fastify (streaming multipart file handler, WebSocket push server)
- **Database**: SQLite with FTS5 full-text search (`node:sqlite`)
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons
- **Discovery**: Automatic interface detection for Tailscale and local network adapters

---

## 📄 License

MIT License. Free to use and modify.
