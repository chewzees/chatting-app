# WhatsApp Clone Setup Instructions

## Prerequisites

Before running this WhatsApp clone, you need to install:

1. **Node.js and npm** (version 16 or higher)
   - Download from: https://nodejs.org/
   - This includes npm (Node Package Manager)

2. **Optional: Yarn** (alternative to npm)
   - Install globally: `npm install -g yarn`

## Installation Steps

1. **Open a terminal/command prompt** in the project directory

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Build the CSS:**
   ```bash
   npm run build:css
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

   Or start server and client separately:
   ```bash
   # Terminal 1 - Start the server
   npm run server
   
   # Terminal 2 - Start the client (optional, for auto-reload)
   npm run client
   ```

5. **Open your browser** and navigate to:
   ```
   http://localhost:3001
   ```

## Features Included

✅ **Core Features:**
- User registration and authentication
- Real-time messaging with Socket.io
- File and image sharing
- Voice message recording
- Emoji picker
- Search functionality
- Typing indicators
- Message status (sent, delivered, read)
- Online/offline status
- Dark/light theme
- Responsive design (mobile + desktop)
- PWA support
- Push notifications
- Settings and profile management

✅ **Technical Features:**
- WebSocket real-time communication
- File upload with preview
- Voice recording with WebRTC
- Responsive CSS with Tailwind
- Progressive Web App (PWA)
- Service Worker for offline support
- Local storage for user sessions
- Modern ES6+ JavaScript

## Usage

1. **Register a new account** or login with existing credentials
2. **Start chatting** by selecting a user from the contacts list
3. **Send messages, images, files, and voice notes**
4. **Customize your experience** with themes and settings

## Project Structure

```
wasap/
├── server.js              # Main server file
├── index.html             # Main HTML file
├── js/app.js              # Client-side JavaScript
├── src/input.css          # Tailwind CSS source
├── dist/output.css        # Compiled CSS (generated)
├── package.json           # Project dependencies
├── tailwind.config.js     # Tailwind configuration
├── manifest.json          # PWA manifest
├── sw.js                  # Service worker
├── favicon.ico            # App favicon
└── icons/                 # PWA icons
```

## Troubleshooting

**If npm is not recognized:**
- Install Node.js from https://nodejs.org/
- Restart your terminal/command prompt

**If CSS is not loading:**
- Run `npm run build:css` to compile Tailwind CSS
- Check if `dist/output.css` exists

**If Socket.io connection fails:**
- Make sure the server is running on port 3001
- Check firewall settings

**For mobile testing:**
- The app is fully responsive and works on mobile browsers
- For best experience, add to home screen (PWA feature)

## Advanced Features

- **Group Chats:** Create and manage group conversations
- **Message Editing:** Edit sent messages
- **Message Deletion:** Delete messages for everyone
- **Voice/Video Calls:** Placeholder for future WebRTC implementation
- **Push Notifications:** Real-time notifications even when app is closed

Enjoy your WhatsApp clone! 🚀
