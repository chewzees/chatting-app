# Upgrade notes (2026-07)

## What changed
- Real login/register (`demo1`/`demo` and `demo2`/`demo`)
- MySQL persistence enabled by default
- Multi-user messaging via PHP APIs + polling (`api/realtime.php`)
- Optional Socket.io on port 3001 for calls/presence (`npm run server`)
- Status stories UI wired; communities search works
- File uploads to `uploads/` (`api/upload.php`)
- PWA icons + service worker for the enhanced app
- Path auto-detection (no more hardcoded `/wasap/`)

## Open the app
http://localhost/everything%20that%20work/Chatting%20app/

## Two-browser live chat
1. Browser A → login `demo1` / `demo`
2. Browser B (or Incognito) → login `demo2` / `demo`
3. Open the shared DM and send messages

## Optional realtime / calls
```bash
npm install
npm run server
```
Voice/video call buttons use WebRTC + Socket.io signaling on `:3001`.
