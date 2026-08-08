/**
 * Upgrade layer for enhanced-whatsapp-fixed.html
 * Auth, MySQL API, polling realtime, uploads, WebRTC calls, status panel wiring.
 */
(function () {
  'use strict';

  const TOKEN_KEY = 'whatsapp_auth_token';
  const USER_KEY = 'whatsapp_auth_user';
  const SOCKET_URL_KEY = 'whatsapp_socket_url';

  function detectApiBase() {
    const path = window.location.pathname.replace(/[^/]*$/, '');
    return path + (path.endsWith('/') ? '' : '/') + 'api/';
  }

  function detectAppBase() {
    return window.location.pathname.replace(/[^/]*$/, '');
  }

  function mediaUrl(path) {
    if (!path) return '';
    if (/^(https?:|data:|blob:)/i.test(path)) return path;
    const base = detectAppBase();
    return base + path.replace(/^\//, '');
  }

  function makeAvatarDataUri(name, bg) {
    const label = String(name || 'U')
      .trim()
      .split(/\s+/)
      .map((p) => p[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';
    const color = (bg || '25D366').replace(/^#/, '');
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">' +
      '<rect width="80" height="80" rx="40" fill="#' +
      color +
      '"/>' +
      '<text x="40" y="46" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="28" font-weight="700" fill="#fff">' +
      label +
      '</text></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  function safeAvatar(url, name, bg) {
    if (!url) return makeAvatarDataUri(name, bg);
    // Keep real photos (data URLs, blobs, uploaded files)
    if (/^(data:|blob:)/i.test(url)) return url;
    // Broken / generic avatar CDNs → local initials
    if (/ui-avatars\.com|via\.placeholder\.com|placekitten|placehold\.it/i.test(url)) {
      return makeAvatarDataUri(name, bg);
    }
    // Relative upload paths → absolute app URL
    if (!/^(https?:)?\/\//i.test(url) || /\/uploads\//i.test(url)) {
      return mediaUrl(url);
    }
    return url;
  }

  window.makeAvatarDataUri = makeAvatarDataUri;
  window.safeAvatar = safeAvatar;
  window.mediaUrl = mediaUrl;

  function getApp() {
    try {
      if (typeof whatsapp !== 'undefined' && whatsapp) return whatsapp;
    } catch (e) {}
    return window.whatsapp || null;
  }

  window.WhatsAppUpgrade = {
    token: localStorage.getItem(TOKEN_KEY) || null,
    socket: null,
    pollTimer: null,
    since: new Date().toISOString(),
    pc: null,
    localStream: null,
    remoteStream: null,
    callChatId: null,
    callPeerId: null,
    isCaller: false,

    apiBase() {
      const app = getApp();
      return (app && app.apiBaseUrl) || detectApiBase();
    },

    authHeaders(json = true) {
      const h = {};
      if (json) h['Content-Type'] = 'application/json';
      if (this.token) {
        h['Authorization'] = 'Bearer ' + this.token;
        h['X-Auth-Token'] = this.token;
      }
      return h;
    },

    async api(endpoint, method = 'GET', data = null, isForm = false) {
      let url = this.apiBase() + endpoint;
      // Apache often strips Authorization — also pass token in query for reliability
      if (this.token && !/[?&]token=/.test(url)) {
        url += (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(this.token);
      }
      const opts = { method, headers: this.authHeaders(!isForm) };
      if (data && method !== 'GET') {
        opts.body = isForm ? data : JSON.stringify(data);
        if (isForm) delete opts.headers['Content-Type'];
      }
      const res = await fetch(url, opts);
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.success === false) {
        const err = new Error(result.message || ('HTTP ' + res.status));
        err.status = res.status;
        throw err;
      }
      return result.data;
    },

    persistSession(user, token) {
      if (token) {
        this.token = token;
        localStorage.setItem(TOKEN_KEY, token);
      }
      if (user) {
        try {
          // Keep a real photo if the incoming payload would wipe it with a placeholder
          const prev = this.cachedUser();
          const merged = this.mergeUserProfile(prev, user);
          localStorage.setItem(USER_KEY, JSON.stringify(merged));
          return merged;
        } catch (e) {}
      }
      return user;
    },

    isPlaceholderAvatar(url) {
      return !url || /ui-avatars\.com|via\.placeholder\.com|placekitten|placehold\.it/i.test(String(url));
    },

    isRealAvatar(url) {
      return !!(url && (/^(data:|blob:)/i.test(url) || /\/uploads\//i.test(url)));
    },

    mergeUserProfile(cached, incoming) {
      const base = { ...(cached || {}), ...(incoming || {}) };
      const cAvatar = cached && cached.avatar;
      const iAvatar = incoming && incoming.avatar;
      if (this.isRealAvatar(cAvatar) && this.isPlaceholderAvatar(iAvatar)) {
        base.avatar = cAvatar;
      } else if (iAvatar) {
        base.avatar = iAvatar;
      } else if (cAvatar) {
        base.avatar = cAvatar;
      }
      // Prefer non-empty profile fields from either side
      ['name', 'username', 'phone', 'status', 'about'].forEach((k) => {
        if (!base[k] && cached && cached[k]) base[k] = cached[k];
      });
      if (incoming && incoming.privacy_json && !base.privacy) {
        try {
          base.privacy = typeof incoming.privacy_json === 'string'
            ? JSON.parse(incoming.privacy_json)
            : incoming.privacy_json;
        } catch (e) {}
      }
      if (incoming && incoming.privacy) base.privacy = incoming.privacy;
      return base;
    },

    cachedUser() {
      try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      } catch (e) {
        return null;
      }
    },

    clearSession() {
      this.token = null;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },

    showLogin() {
      const el = document.getElementById('authOverlay');
      if (!el) return;
      el.classList.add('is-open');
      el.classList.remove('show');
      el.setAttribute('aria-hidden', 'false');
      document.body.classList.add('auth-open');
    },

    hideLogin() {
      const el = document.getElementById('authOverlay');
      if (!el) return;
      el.classList.remove('is-open', 'show');
      el.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('auth-open');
      ['customModalOverlay', 'callModal', 'statusCreateModal', 'statusModal', 'pollModal', 'contactModal'].forEach((id) => {
        const node = document.getElementById(id);
        if (node) {
          node.classList.remove('show');
          if (id === 'statusModal') node.style.display = 'none';
        }
      });
    },

    async login(username, password) {
      const data = await this.api('auth.php', 'POST', {
        action: 'login',
        username,
        password,
      });
      this.persistSession(data.user, data.token);
      this.hideLogin();
      this.applyUser(data.user);
      try {
        await this.afterAuth();
        if (typeof showPrivacyToast === 'function') {
          showPrivacyToast('Signed in as ' + data.user.name);
        }
      } catch (e) {
        console.warn('afterAuth error', e);
      }
      return data;
    },

    async register(username, password, name) {
      const data = await this.api('auth.php', 'POST', {
        action: 'register',
        username,
        password,
        name,
      });
      this.persistSession(data.user, data.token);
      this.hideLogin();
      this.applyUser(data.user);
      try {
        await this.afterAuth();
        if (typeof showPrivacyToast === 'function') {
          showPrivacyToast('Account created');
        }
      } catch (e) {
        console.warn('afterAuth error', e);
      }
      return data;
    },

    async logout() {
      try {
        if (this.token) await this.api('auth.php', 'POST', { action: 'logout' });
      } catch (e) {}
      this.clearSession();
      this.stopRealtime();
      if (this.socket) {
        this.socket.disconnect();
        this.socket = null;
      }
      this.showLogin();
      setAuthMode('login');
    },

    applyUser(user) {
      if (!user) return;
      const name = user.name || user.username || 'You';
      const rawAvatar = user.avatar;
      const avatar = safeAvatar(rawAvatar, name, '25D366');
      const whatsapp = getApp();
      // Persist raw avatar (uploads/… or data:) so refresh can restore the real photo
      const toCache = { ...user, name, avatar: rawAvatar || avatar };

      if (whatsapp) {
        whatsapp.currentUser = {
          id: user.id,
          name,
          avatar,
          status: user.status || 'Available',
          username: user.username,
          phone: user.phone || '',
          about: user.status || user.about || 'Hey there! I am using WhatsApp.',
        };
      }
      try { localStorage.setItem(USER_KEY, JSON.stringify(toCache)); } catch (e) {}

      const avatarEl = document.getElementById('userAvatar');
      const nameEl = document.getElementById('userName');
      if (avatarEl) {
        avatarEl.onerror = function () {
          this.onerror = null;
          this.src = makeAvatarDataUri(name, '25D366');
        };
        avatarEl.src = avatar;
        avatarEl.alt = name;
      }
      if (nameEl) nameEl.textContent = name;
      const statusSpan = document.querySelector('.user-status span');
      if (statusSpan) statusSpan.textContent = user.status || 'Available';

      const pAvatar = document.getElementById('profileAvatar');
      const pName = document.getElementById('profileName');
      const pNameDisplay = document.getElementById('profileNameDisplay');
      const pAbout = document.getElementById('profileAbout');
      const pAboutDisplay = document.getElementById('profileAboutDisplay');
      const pPhone = document.getElementById('profilePhoneDisplay');
      if (pAvatar) {
        pAvatar.onerror = function () {
          this.onerror = null;
          this.src = makeAvatarDataUri(name, '25D366');
        };
        pAvatar.src = avatar;
      }
      if (pName) pName.textContent = name;
      if (pNameDisplay) pNameDisplay.textContent = name;
      if (pAbout) pAbout.textContent = user.status || user.about || 'Hey there! I am using WhatsApp.';
      if (pAboutDisplay) pAboutDisplay.textContent = user.status || user.about || 'Hey there! I am using WhatsApp.';
      if (pPhone && user.phone) pPhone.textContent = user.phone;
    },

    async afterAuth() {
      const whatsapp = getApp();
      if (!whatsapp) return;
      whatsapp.authToken = this.token;
      whatsapp.useMysql = true;
      whatsapp.mysqlAvailable = true;
      whatsapp.simulateBot = false;

      // Re-apply cached/auth user in case localStorage load overwrote it
      const cached = this.cachedUser();
      if (cached) this.applyUser(cached);

      try {
        const chats = await whatsapp.loadChatsFromMysql();
        whatsapp.chats = chats;
        for (const chat of chats) {
          const msgs = await whatsapp.loadMessagesFromMysql(chat.id);
          whatsapp.messages.set(
            chat.id,
            msgs.map((m) => this.normalizeMessage(m))
          );
        }
        whatsapp.renderChatList();
        if (whatsapp.chats.length && !whatsapp.activeChat) {
          whatsapp.openChat(whatsapp.chats[0]);
        }
      } catch (e) {
        console.warn('Load chats failed', e);
      }

      this.startRealtime();
      this.connectSocket();
      if (typeof loadStatusData === 'function') {
        await this.syncStatusesFromServer();
      }
    },

    normalizeMessage(m) {
      return {
        ...m,
        senderId: m.sender_id || m.senderId,
        fileUrl: m.file_url || m.fileUrl || m.fileData,
        audioUrl: m.audio_data || m.audioUrl,
        timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
      };
    },

    startRealtime() {
      this.stopRealtime();
      const tick = async () => {
        if (!this.token) return;
        try {
          const data = await this.api(
            'realtime.php?since=' + encodeURIComponent(this.since) + '&timeout=1'
          );
          if (data && data.server_time) this.since = data.server_time;
          if (data && data.messages && data.messages.length) {
            this.ingestMessages(data.messages);
          }
          if (data && data.online_users && getApp()) {
            this.applyPresence(data.online_users);
          }
        } catch (e) {
          /* offline / not authed */
        }
        this.pollTimer = setTimeout(tick, 2500);
      };
      tick();
    },

    stopRealtime() {
      if (this.pollTimer) clearTimeout(this.pollTimer);
      this.pollTimer = null;
    },

    ingestMessages(messages) {
      if (!getApp()) return;
      let changed = false;
      for (const raw of messages) {
        const m = this.normalizeMessage(raw);
        const chatId = raw.chat_id || m.chat_id;
        if (!chatId) continue;
        if (!whatsapp.messages.has(chatId)) whatsapp.messages.set(chatId, []);
        const list = whatsapp.messages.get(chatId);
        if (list.some((x) => x.id === m.id)) continue;
        if (m.senderId === whatsapp.currentUser.id) continue;
        list.push(m);
        const chat = whatsapp.chats.find((c) => c.id === chatId);
        if (chat) {
          chat.lastMessage = m.content || '[media]';
          chat.lastMessageTime = m.timestamp;
          if (!whatsapp.activeChat || whatsapp.activeChat.id !== chatId) {
            chat.unreadCount = (chat.unreadCount || 0) + 1;
          }
        }
        changed = true;
        if (whatsapp.activeChat && whatsapp.activeChat.id === chatId) {
          whatsapp.renderMessages();
        }
      }
      if (changed) whatsapp.renderChatList();
    },

    applyPresence(onlineUsers) {
      const set = new Set((onlineUsers || []).map((u) => u.id || u));
      whatsapp.chats.forEach((chat) => {
        if (chat.is_group || chat.isGroup) return;
        const other = (chat.participants || []).find(
          (p) => p.id !== whatsapp.currentUser.id
        );
        if (other) {
          chat.status = set.has(other.id) ? 'online' : 'offline';
        }
      });
      whatsapp.renderChatList();
    },

    connectSocket() {
      if (typeof io === 'undefined') return;
      const url =
        localStorage.getItem(SOCKET_URL_KEY) ||
        (location.protocol === 'https:' ? '' : 'http://localhost:3001');
      try {
        if (this.socket) this.socket.disconnect();
        this.socket = io(url, {
          auth: { token: this.token },
          transports: ['websocket', 'polling'],
          timeout: 3000,
          reconnectionAttempts: 5,
        });
        this.socket.on('connect', () => {
          console.log('🔌 Socket connected');
          this.socket.emit('join', { userId: whatsapp.currentUser.id });
        });
        this.socket.on('message', (msg) => {
          this.ingestMessages([msg]);
        });
        this.socket.on('typing', (payload) => {
          const chat = whatsapp.chats.find((c) => c.id === payload.chatId);
          if (chat) {
            chat.isTyping = !!payload.isTyping;
            whatsapp.renderChatList();
          }
        });
        this.socket.on('call:offer', (data) => this.onCallOffer(data));
        this.socket.on('call:answer', (data) => this.onCallAnswer(data));
        this.socket.on('call:ice', (data) => this.onCallIce(data));
        this.socket.on('call:end', () => this.endCall(false));
        this.socket.on('connect_error', () => {
          /* polling still works */
        });
      } catch (e) {
        console.warn('Socket unavailable, using poll only');
      }
    },

    emitMessage(chatId, message) {
      if (this.socket && this.socket.connected) {
        this.socket.emit('message', { ...message, chat_id: chatId, chatId });
      }
    },

    async uploadFile(file) {
      const fd = new FormData();
      fd.append('file', file);
      return this.api('upload.php', 'POST', fd, true);
    },

    async updateProfile(fields) {
      const updated = await this.api('users.php', 'POST', {
        action: 'update_profile',
        ...fields,
      });
      if (updated) {
        this.persistSession(updated, this.token);
        this.applyUser(updated);
      }
      return updated;
    },

    async setProfilePhoto(file) {
      if (!file) throw new Error('No file selected');
      if (!file.type.startsWith('image/')) throw new Error('Please choose an image file');
      if (file.size > 8 * 1024 * 1024) throw new Error('Image must be under 8MB');

      let avatarUrl = null;
      if (this.token) {
        try {
          const up = await this.uploadFile(file);
          avatarUrl = up.url || up.file_url || up.path;
        } catch (e) {
          console.warn('Upload failed, using local preview', e);
        }
      }

      // Fallback: compressed data URL (still persists in auth cache)
      if (!avatarUrl) {
        avatarUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              const max = 512;
              let w = img.width;
              let h = img.height;
              if (w > max || h > max) {
                const scale = Math.min(max / w, max / h);
                w = Math.round(w * scale);
                h = Math.round(h * scale);
              }
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              canvas.getContext('2d').drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.85));
            };
            img.onerror = () => reject(new Error('Could not read image'));
            img.src = reader.result;
          };
          reader.onerror = () => reject(new Error('Could not read file'));
          reader.readAsDataURL(file);
        });
      }

      const displayUrl = safeAvatar(avatarUrl, (getApp() && getApp().currentUser && getApp().currentUser.name) || 'You', '25D366');

      if (this.token) {
        try {
          await this.updateProfile({ avatar: avatarUrl });
        } catch (e) {
          // Still apply locally if API fails
          console.warn('Profile API update failed', e);
          const cached = this.cachedUser() || {};
          const merged = { ...cached, avatar: avatarUrl };
          this.persistSession(merged, this.token);
          this.applyUser(merged);
        }
      } else {
        const app = getApp();
        if (app && app.currentUser) {
          app.currentUser.avatar = displayUrl;
        }
        this.applyUser({
          ...(this.cachedUser() || {}),
          ...(app && app.currentUser ? app.currentUser : {}),
          avatar: displayUrl,
          name: (app && app.currentUser && app.currentUser.name) || 'You',
        });
      }

      const app = getApp();
      if (app && typeof app.saveToStorage === 'function') app.saveToStorage();
      return displayUrl;
    },

    async syncStatusesFromServer() {
      try {
        const rows = await this.api('statuses.php');
        const mapped = (rows || []).map((s) => ({
          id: s.id,
          userId: s.user_id != null ? String(s.user_id) : s.user_id,
          userName: s.user_name,
          userAvatar: safeAvatar(s.user_avatar, s.user_name, '25D366'),
          type: s.media_type === 'image' || s.media_url ? 'photo' : 'text',
          content: s.media_url ? mediaUrl(s.media_url) : s.content,
          background: s.background || 'default',
          timestamp: new Date(s.created_at),
          viewed: !!s.viewed_by_me,
          viewers: (s.views || []).map((v) => (v.viewer_id != null ? String(v.viewer_id) : v.viewer_id)),
        }));
        if (typeof setStatusStore === 'function') {
          setStatusStore(mapped);
        } else {
          window.statusData = mapped;
        }
        try {
          localStorage.setItem('whatsapp_status_data', JSON.stringify(mapped));
        } catch (e) {}
        if (typeof renderStatusList === 'function') renderStatusList();
      } catch (e) {
        console.warn('Status sync failed', e);
      }
    },

    async postStatus(type, content, background) {
      let media_url = null;
      let media_type = type === 'photo' ? 'image' : 'text';
      let text = content;
      if (type === 'photo' && content && content.startsWith('data:')) {
        const blob = await (await fetch(content)).blob();
        const file = new File([blob], 'status.jpg', { type: blob.type || 'image/jpeg' });
        const up = await this.uploadFile(file);
        media_url = up.url;
        text = null;
      }
      await this.api('statuses.php', 'POST', {
        content: text,
        media_url,
        media_type,
        background,
      });
      await this.syncStatusesFromServer();
    },

    // —— WebRTC calls ——
    async startCall(video) {
      if (!whatsapp.activeChat) return;
      this.callChatId = whatsapp.activeChat.id;
      const other = (whatsapp.activeChat.participants || []).find(
        (p) => p.id !== whatsapp.currentUser.id
      );
      this.callPeerId = other ? other.id : whatsapp.activeChat.id;
      this.isCaller = true;
      await this.setupPeer(video);
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      this.showCallUI(video, whatsapp.activeChat.name, true);
      if (this.socket && this.socket.connected) {
        this.socket.emit('call:offer', {
          to: this.callPeerId,
          from: whatsapp.currentUser.id,
          chatId: this.callChatId,
          offer,
          video,
        });
      } else {
        showPrivacyToast('Call signaling needs Node server on :3001', 'error');
      }
    },

    async setupPeer(video) {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: !!video,
      });
      const localEl = document.getElementById('localVideo');
      if (localEl) {
        localEl.srcObject = this.localStream;
        localEl.muted = true;
      }
      this.pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      this.localStream.getTracks().forEach((t) => this.pc.addTrack(t, this.localStream));
      this.pc.ontrack = (ev) => {
        const remoteEl = document.getElementById('remoteVideo');
        if (remoteEl) remoteEl.srcObject = ev.streams[0];
      };
      this.pc.onicecandidate = (ev) => {
        if (ev.candidate && this.socket) {
          this.socket.emit('call:ice', {
            to: this.callPeerId,
            from: whatsapp.currentUser.id,
            candidate: ev.candidate,
          });
        }
      };
    },

    async onCallOffer(data) {
      this.callPeerId = data.from;
      this.callChatId = data.chatId;
      this.isCaller = false;
      const accept = await showCustomConfirm(
        (data.video ? 'Video' : 'Voice') + ' call incoming. Accept?',
        'Incoming call'
      );
      if (!accept) {
        if (this.socket) this.socket.emit('call:end', { to: data.from });
        return;
      }
      await this.setupPeer(!!data.video);
      await this.pc.setRemoteDescription(data.offer);
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      this.showCallUI(!!data.video, 'Incoming call', false);
      this.socket.emit('call:answer', {
        to: data.from,
        from: whatsapp.currentUser.id,
        answer,
      });
    },

    async onCallAnswer(data) {
      if (this.pc) await this.pc.setRemoteDescription(data.answer);
    },

    async onCallIce(data) {
      if (this.pc && data.candidate) {
        try {
          await this.pc.addIceCandidate(data.candidate);
        } catch (e) {}
      }
    },

    showCallUI(video, title, outbound) {
      const modal = document.getElementById('callModal');
      if (!modal) return;
      document.getElementById('callTitle').textContent =
        (video ? 'Video' : 'Voice') + ' — ' + title;
      document.getElementById('localVideo').style.display = video ? 'block' : 'none';
      modal.classList.add('show');
    },

    endCall(notify = true) {
      const modal = document.getElementById('callModal');
      if (modal) modal.classList.remove('show');
      if (this.localStream) {
        this.localStream.getTracks().forEach((t) => t.stop());
        this.localStream = null;
      }
      if (this.pc) {
        this.pc.close();
        this.pc = null;
      }
      if (notify && this.socket && this.callPeerId) {
        this.socket.emit('call:end', { to: this.callPeerId });
      }
      this.callPeerId = null;
      this.callChatId = null;
    },

    patchWhatsApp() {
      const whatsapp = getApp();
      if (!whatsapp) return;
      const self = this;

      whatsapp.apiBaseUrl = detectApiBase();
      whatsapp.useMysql = true;
      whatsapp.authToken = this.token;
      whatsapp.simulateBot = !this.token;

      whatsapp.apiRequest = async function (endpoint, method = 'GET', data = null) {
        let url = whatsapp.apiBaseUrl + endpoint;
        if (self.token && !/[?&]token=/.test(url)) {
          url += (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(self.token);
        }
        const options = {
          method,
          headers: self.authHeaders(true),
        };
        if (data && method !== 'GET') options.body = JSON.stringify(data);
        const response = await fetch(url, options);
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'API failed');
        return result.data;
      };

      whatsapp.checkMysqlAvailability = async function () {
        try {
          const res = await fetch(whatsapp.apiBaseUrl + 'health.php');
          const result = await res.json();
          whatsapp.mysqlAvailable = !!(result && result.success);
          whatsapp.useMysql = whatsapp.mysqlAvailable;
        } catch (e) {
          whatsapp.mysqlAvailable = false;
          whatsapp.useMysql = false;
        }
      };

      const origSend = whatsapp.sendMessage.bind(whatsapp);
      whatsapp.sendMessage = function () {
        const input = document.getElementById('messageInput');
        const content = input.value.trim();
        if (!content || !this.activeChat) return;

        const message = {
          id: 'msg' + Date.now(),
          senderId: this.currentUser.id,
          sender_id: this.currentUser.id,
          chat_id: this.activeChat.id,
          content,
          timestamp: new Date(),
          type: 'text',
          status: 'sent',
        };

        if (!this.messages.has(this.activeChat.id)) {
          this.messages.set(this.activeChat.id, []);
        }
        this.messages.get(this.activeChat.id).push(message);
        this.activeChat.lastMessage = content;
        this.activeChat.lastMessageTime = new Date();
        input.value = '';
        this.toggleSendButton();
        this.renderMessages();
        this.renderChatList();

        if (this.useMysql && this.mysqlAvailable && self.token) {
          this.saveMessageToMysql({
            ...message,
            chat_id: this.activeChat.id,
            sender_id: this.currentUser.id,
          });
          this.saveChatToMysql(this.activeChat);
          self.emitMessage(this.activeChat.id, message);
        } else {
          this.saveToStorage();
          if (this.simulateBot !== false) {
            setTimeout(() => this.simulateResponse(), 1000 + Math.random() * 3000);
          }
        }
      };

      whatsapp.simulateResponse = function () {
        if (self.token && this.useMysql) return; // no fake bots when multi-user
        // fall through to original only when offline demo
        const responses = [
          "That's interesting! 🤔",
          'I totally agree! 👍',
          'Really? Tell me more!',
          'Sounds great! 😊',
        ];
        if (!this.activeChat) return;
        const response = responses[Math.floor(Math.random() * responses.length)];
        const message = {
          id: 'msg' + Date.now(),
          senderId: this.activeChat.id,
          content: response,
          timestamp: new Date(),
          type: 'text',
          status: 'delivered',
        };
        this.messages.get(this.activeChat.id).push(message);
        this.activeChat.lastMessage = response;
        this.activeChat.lastMessageTime = new Date();
        this.renderMessages();
        this.renderChatList();
        this.saveToStorage();
      };

      // Don't let localStorage restore overwrite the signed-in account
      if (typeof whatsapp.loadFromLocalStorage === 'function') {
        const origLocal = whatsapp.loadFromLocalStorage.bind(whatsapp);
        whatsapp.loadFromLocalStorage = function () {
          origLocal();
          const cached = self.cachedUser();
          if (self.token && cached) {
            self.applyUser(cached);
          }
        };
      }

      if (typeof whatsapp.loadFromMysql === 'function') {
        const origMysql = whatsapp.loadFromMysql.bind(whatsapp);
        whatsapp.loadFromMysql = async function () {
          await origMysql();
          const cached = self.cachedUser();
          if (self.token && cached) {
            self.applyUser(cached);
          }
        };
      }
    },

    async boot() {
      const wait = () =>
        new Promise((resolve) => {
          const t = setInterval(() => {
            if (getApp()) {
              clearInterval(t);
              resolve();
            }
          }, 50);
          setTimeout(() => {
            clearInterval(t);
            resolve();
          }, 8000);
        });
      await wait();
      this.patchWhatsApp();

      this.token = localStorage.getItem(TOKEN_KEY) || null;

      if (this.token) {
        // Stay logged in immediately using cached profile — never flash login
        const cached = this.cachedUser();
        if (cached) this.applyUser(cached);
        this.hideLogin();

        const reapply = () => {
          const u = this.cachedUser();
          if (u) this.applyUser(u);
        };
        // loadFromStorage can race and briefly overwrite the header — re-apply after it
        setTimeout(reapply, 200);
        setTimeout(reapply, 800);
        setTimeout(reapply, 1600);

        try {
          const user = await this.api('auth.php?action=me');
          const merged = this.persistSession(user, this.token) || this.mergeUserProfile(cached, user);
          this.applyUser(merged);
          if (merged.privacy && typeof loadPrivacySettings === 'function') {
            try {
              localStorage.setItem('whatsapp_privacy_settings', JSON.stringify({
                ...(JSON.parse(localStorage.getItem('whatsapp_privacy_settings') || '{}')),
                ...merged.privacy,
              }));
            } catch (e) {}
          }
          await this.afterAuth();
          reapply();
          if (typeof window.restoreAllPreferences === 'function') window.restoreAllPreferences();
        } catch (e) {
          console.warn('Session verify failed', e);
          const status = e.status || 0;
          // Only force logout when the server explicitly rejects the token
          if (status === 401 || status === 403) {
            this.clearSession();
            this.showLogin();
          } else {
            // Network / server hiccup — keep session
            this.hideLogin();
            if (cached) this.applyUser(cached);
            try { await this.afterAuth(); } catch (err) {}
            reapply();
          }
        }
      } else {
        this.showLogin();
      }
      if (typeof window.restoreAllPreferences === 'function') {
        window.restoreAllPreferences();
      }
    },
  };

  const DEMO_ACCOUNTS = {
    demo1: { username: 'demo1', password: 'demo', label: 'Demo User 1' },
    demo2: { username: 'demo2', password: 'demo', label: 'Demo User 2' },
  };

  window.fillDemoAccount = function (which) {
    const account = DEMO_ACCOUNTS[which] || DEMO_ACCOUNTS.demo1;
    const userEl = document.getElementById('authUsername');
    const passEl = document.getElementById('authPassword');
    const err = document.getElementById('authError');
    if (err) err.textContent = '';
    if (userEl) userEl.value = account.username;
    if (passEl) passEl.value = account.password;
    const b1 = document.getElementById('authFillDemo1');
    const b2 = document.getElementById('authFillDemo2');
    if (b1) b1.classList.toggle('is-selected', which === 'demo1');
    if (b2) b2.classList.toggle('is-selected', which === 'demo2');
    setAuthMode('login');
    document.getElementById('authSubmitBtn')?.focus();
  };

  window.toggleAuthManual = function (forceOpen) {
    const panel = document.getElementById('authManual');
    const toggle = panel?.querySelector('.auth-manual-toggle');
    if (!panel) return;
    const open = typeof forceOpen === 'boolean' ? forceOpen : !panel.classList.contains('is-open');
    panel.classList.toggle('is-open', open);
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  // Global UI helpers used by HTML buttons
  window.setAuthMode = function (mode) {
    const overlay = document.getElementById('authOverlay');
    const nameField = document.getElementById('authNameField');
    const submitBtn = document.getElementById('authSubmitBtn');
    const switchEl = document.getElementById('authSwitch');
    const tabLogin = document.getElementById('authTabLogin');
    const tabRegister = document.getElementById('authTabRegister');
    const err = document.getElementById('authError');
    const pass = document.getElementById('authPassword');
    const autofill = document.getElementById('authAutofill');
    if (!overlay) return;

    const isRegister = mode === 'register';
    overlay.dataset.mode = isRegister ? 'register' : 'login';
    if (err) err.textContent = '';
    if (nameField) nameField.classList.toggle('hidden', !isRegister);
    if (tabLogin) tabLogin.classList.toggle('active', !isRegister);
    if (tabRegister) tabRegister.classList.toggle('active', isRegister);
    if (submitBtn) submitBtn.textContent = isRegister ? 'Create account' : 'Log in';
    if (pass) pass.autocomplete = isRegister ? 'new-password' : 'current-password';
    if (autofill) autofill.style.display = isRegister ? 'none' : '';
    if (switchEl) {
      switchEl.innerHTML = isRegister
        ? 'Already have an account? <button type="button" onclick="setAuthMode(\'login\')">Log in</button>'
        : 'Don\'t have an account? <button type="button" onclick="setAuthMode(\'register\')">Create one</button>';
    }
    if (isRegister) {
      const userEl = document.getElementById('authUsername');
      const passEl = document.getElementById('authPassword');
      const nameEl = document.getElementById('authName');
      if (userEl && (userEl.value === 'demo1' || userEl.value === 'demo2')) userEl.value = '';
      if (passEl && passEl.value === 'demo') passEl.value = '';
      if (nameEl) nameEl.focus();
    } else {
      // Keep autofill ready for login
      const userEl = document.getElementById('authUsername');
      const passEl = document.getElementById('authPassword');
      if (userEl && !userEl.value) userEl.value = 'demo1';
      if (passEl && !passEl.value) passEl.value = 'demo';
      document.getElementById('authUsername')?.focus();
    }
  };

  window.authFormSubmit = async function () {
    const mode = document.getElementById('authOverlay')?.dataset.mode || 'login';
    if (mode === 'register') return authRegisterSubmit();
    return authLoginSubmit();
  };

  window.authLoginSubmit = async function () {
    const u = document.getElementById('authUsername').value.trim();
    const p = document.getElementById('authPassword').value;
    const err = document.getElementById('authError');
    err.textContent = '';
    if (!u || !p) {
      err.textContent = 'Enter username and password';
      return;
    }
    const btn = document.getElementById('authSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
    try {
      await WhatsAppUpgrade.login(u, p);
    } catch (e) {
      err.textContent = e.message || 'Login failed';
    } finally {
      if (btn) {
        btn.disabled = false;
        const mode = document.getElementById('authOverlay')?.dataset.mode || 'login';
        btn.textContent = mode === 'register' ? 'Create account' : 'Log in';
      }
    }
  };

  window.authRegisterSubmit = async function () {
    const u = document.getElementById('authUsername').value.trim();
    const p = document.getElementById('authPassword').value;
    const n = document.getElementById('authName').value.trim() || u;
    const err = document.getElementById('authError');
    err.textContent = '';
    if (!u || !p) {
      err.textContent = 'Enter username and password';
      return;
    }
    if (p.length < 4) {
      err.textContent = 'Password must be at least 4 characters';
      return;
    }
    const btn = document.getElementById('authSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Creating…'; }
    try {
      await WhatsAppUpgrade.register(u, p, n);
    } catch (e) {
      err.textContent = e.message || 'Register failed';
    } finally {
      if (btn) {
        btn.disabled = false;
        const mode = document.getElementById('authOverlay')?.dataset.mode || 'login';
        btn.textContent = mode === 'register' ? 'Create account' : 'Log in';
      }
    }
  };

  window.authLogout = function () {
    WhatsAppUpgrade.logout();
  };

  window.endActiveCall = function () {
    WhatsAppUpgrade.endCall(true);
  };

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => WhatsAppUpgrade.boot(), 300);
    // Enter key submits auth form
    ['authName', 'authUsername', 'authPassword'].forEach((id) => {
      document.getElementById(id)?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          authFormSubmit();
        }
      });
    });
  });
})();
