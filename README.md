# Chatting

A modern messaging web app with real-time chat, status updates, communities, calls, and an editorial dark UI. Works on desktop and mobile (including as a PWA).

**Repository:** [chewzees/chatting-app](https://github.com/chewzees/chatting-app)

## Screenshots

### Desktop

#### Login
![Login](screenshots/01-login.png)

#### Register
![Register](screenshots/02-register.png)

#### Chats & welcome
![Chats welcome](screenshots/03-chats-welcome.png)

#### Conversation
![Chat conversation](screenshots/04-chat-conversation.png)

#### Calls
![Calls](screenshots/05-calls.png)

#### Status
![Status](screenshots/06-status.png)

#### Channels
![Channels](screenshots/07-channels.png)

#### Communities
![Communities](screenshots/08-communities.png)

#### Settings (sidebar)
![Settings rail](screenshots/09-settings-rail.png)

#### Settings modal
![Settings modal](screenshots/10-settings-modal.png)

#### Privacy
![Privacy](screenshots/11-privacy.png)

#### New contact
![New contact](screenshots/12-new-contact.png)

#### Media
![Media](screenshots/13-media.png)

#### Home
![Home](screenshots/14-home-final.png)

### Mobile

#### Mobile login
![Mobile login](screenshots/15-mobile-login.png)

#### Mobile chats
![Mobile chats](screenshots/16-mobile-chats.png)

#### Mobile calls
![Mobile calls](screenshots/17-mobile-calls.png)

#### Mobile status
![Mobile status](screenshots/18-mobile-status.png)

#### Mobile communities
![Mobile communities](screenshots/19-mobile-communities.png)

#### Mobile settings
![Mobile settings](screenshots/20-mobile-settings.png)

#### Mobile conversation
![Mobile conversation](screenshots/21-mobile-conversation.png)

#### Mobile chats (after back)
![Mobile chats back](screenshots/22-mobile-chats-back.png)

---

## Localhost Access (XAMPP)

**Primary URL:** http://localhost/everything%20that%20work/Chatting%20app/  
**App:** http://localhost/everything%20that%20work/Chatting%20app/enhanced-whatsapp-fixed.html  
**Status Dashboard:** http://localhost/everything%20that%20work/Chatting%20app/status.php?format=html

### Demo accounts (multi-user)
- `demo1` / `demo`
- `demo2` / `demo`

Open two browsers, sign in as each, and chat on the shared DM.

See **UPGRADE.md** for the full upgrade notes.

### Prerequisites for Localhost
- XAMPP installed and running
- Apache + MySQL started
- Database seeded (`php database/seed.php`)

## Quick Start

### Option 1: With Node.js (recommended for full features)
```bash
# Install Node.js from https://nodejs.org/ first
npm install
npm run dev
```

### Option 2: Simple demo server
```bash
# On Windows
start.bat

# On macOS/Linux
node simple-server.js
```

Then open http://localhost:3001 in your browser.

## Features

### Core messaging
- Real-time messaging with Socket.io
- Message status indicators (sent, delivered, read)
- Typing indicators
- Reply, search, online/offline status

### Media & files
- Image sharing, file attachments, voice messages
- Emoji picker

### Experience
- Responsive desktop + mobile layout
- Dark editorial theme
- Progressive Web App (PWA)
- Communities, channels, status, and calls views

## Technology stack

- **Frontend:** HTML5, CSS3, JavaScript (ES6+), Socket.io client
- **Backend:** Node.js, Express, Socket.io, JWT, Multer
- **Data:** MySQL via PHP API (XAMPP) + optional Node realtime layer

## Project structure

```
Chatting app/
├── enhanced-whatsapp-fixed.html   # Main app UI
├── api/                           # PHP API endpoints
├── database/                      # Config + seed
├── js/                            # Client helpers / upgrade layer
├── screenshots/                   # README screenshots
├── server.js                      # Express + Socket.io server
├── simple-server.js               # Fallback demo server
├── manifest.json                  # PWA manifest
├── sw.js                          # Service worker
└── README.md
```

## Usage

1. Register a new account or use the demo credentials
2. Customize your profile in Settings
3. Start chatting from the sidebar
4. Explore Status, Channels, Communities, and Calls from the left rail

### Key shortcuts
- **Enter** — Send message
- **Shift + Enter** — New line
- **Ctrl/Cmd + F** — Toggle search
- **Esc** — Close modals and pickers

## License

This project is open-source and available under the MIT License.

---

**Start chatting:** open the app and sign in with `demo1` / `demo`.
