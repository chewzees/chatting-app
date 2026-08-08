class WhatsAppClone {
    constructor() {
        this.socket = null;
        this.currentUser = null;
        this.activeChat = null;
        this.users = [];
        this.messages = new Map();
        this.typingUsers = new Set();
        this.mediaRecorder = null;
        this.recordingData = [];
        this.recordingStartTime = null;
        this.notificationsEnabled = true;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuthentication();
        this.setupTheme();
        this.requestNotificationPermission();
    }

    setupEventListeners() {
        // Auth form listeners
        document.getElementById('loginTab').addEventListener('click', () => this.switchAuthTab('login'));
        document.getElementById('registerTab').addEventListener('click', () => this.switchAuthTab('register'));
        document.getElementById('loginForm').addEventListener('submit', (e) => this.handleLogin(e));
        document.getElementById('registerForm').addEventListener('submit', (e) => this.handleRegister(e));

        // App listeners
        document.getElementById('searchToggle').addEventListener('click', () => this.toggleSearch());
        document.getElementById('settingsToggle').addEventListener('click', () => this.openSettings());
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
        document.getElementById('backToList').addEventListener('click', () => this.showChatList());
        
        // Message input listeners
        const messageInput = document.getElementById('messageInput');
        messageInput.addEventListener('input', () => this.handleTyping());
        messageInput.addEventListener('keydown', (e) => this.handleMessageKeydown(e));
        
        // Button listeners
        document.getElementById('sendButton').addEventListener('click', () => this.sendMessage());
        document.getElementById('attachButton').addEventListener('click', () => this.toggleAttachmentMenu());
        document.getElementById('emojiButton').addEventListener('click', () => this.toggleEmojiPicker());
        document.getElementById('voiceButton').addEventListener('click', () => this.startVoiceRecording());
        
        // New UI listeners
        document.getElementById('moreOptions').addEventListener('click', () => this.toggleHeaderDropdown());
        document.getElementById('newChatBtn').addEventListener('click', () => this.openNewChatDialog());
        document.getElementById('newGroupBtn').addEventListener('click', () => this.openNewGroupDialog());
        
        // File input
        document.getElementById('fileInput').addEventListener('change', (e) => this.handleFileSelect(e));
        
        // Voice recording
        document.getElementById('cancelRecording').addEventListener('click', () => this.cancelVoiceRecording());
        document.getElementById('stopRecording').addEventListener('click', () => this.stopVoiceRecording());
        
        // Settings
        document.getElementById('closeSettings').addEventListener('click', () => this.closeSettings());
        document.getElementById('saveSettings').addEventListener('click', () => this.saveSettings());
        document.getElementById('logoutButton').addEventListener('click', () => this.logout());
        document.getElementById('settingsThemeToggle').addEventListener('click', () => this.toggleTheme());
        document.getElementById('notificationsToggle').addEventListener('click', () => this.toggleNotifications());
        
        // Search
        document.getElementById('searchInput').addEventListener('input', (e) => this.searchContacts(e.target.value));
        
        // Emoji picker
        document.getElementById('emojiPicker').addEventListener('click', (e) => this.handleEmojiClick(e));
        
        // Notification
        document.getElementById('closeNotification').addEventListener('click', () => this.hideNotification());
        
        // Close modals on outside click
        document.addEventListener('click', (e) => this.handleOutsideClick(e));
        
        // Auto-resize textarea
        messageInput.addEventListener('input', () => this.autoResizeTextarea(messageInput));
    }

    checkAuthentication() {
        const token = localStorage.getItem('whatsapp_token');
        const user = localStorage.getItem('whatsapp_user');
        
        if (token && user) {
            this.currentUser = JSON.parse(user);
            this.showApp();
            this.connectSocket();
        } else {
            this.showAuth();
        }
    }

    switchAuthTab(tab) {
        const loginTab = document.getElementById('loginTab');
        const registerTab = document.getElementById('registerTab');
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');
        
        if (tab === 'login') {
            loginTab.classList.add('border-whatsapp-green', 'text-whatsapp-green');
            loginTab.classList.remove('border-transparent', 'text-gray-600', 'dark:text-gray-300');
            registerTab.classList.remove('border-whatsapp-green', 'text-whatsapp-green');
            registerTab.classList.add('border-transparent', 'text-gray-600', 'dark:text-gray-300');
            loginForm.classList.remove('hidden');
            registerForm.classList.add('hidden');
        } else {
            registerTab.classList.add('border-whatsapp-green', 'text-whatsapp-green');
            registerTab.classList.remove('border-transparent', 'text-gray-600', 'dark:text-gray-300');
            loginTab.classList.remove('border-whatsapp-green', 'text-whatsapp-green');
            loginTab.classList.add('border-transparent', 'text-gray-600', 'dark:text-gray-300');
            registerForm.classList.remove('hidden');
            loginForm.classList.add('hidden');
        }
    }

    async handleLogin(e) {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        
        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                localStorage.setItem('whatsapp_token', data.token);
                localStorage.setItem('whatsapp_user', JSON.stringify(data.user));
                this.currentUser = data.user;
                this.showApp();
                this.connectSocket();
            } else {
                this.showAuthError(data.error);
            }
        } catch (error) {
            this.showAuthError('Network error. Please try again.');
        }
    }

    async handleRegister(e) {
        e.preventDefault();
        const name = document.getElementById('registerName').value;
        const username = document.getElementById('registerUsername').value;
        const password = document.getElementById('registerPassword').value;
        
        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, username, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                localStorage.setItem('whatsapp_token', data.token);
                localStorage.setItem('whatsapp_user', JSON.stringify(data.user));
                this.currentUser = data.user;
                this.showApp();
                this.connectSocket();
            } else {
                this.showAuthError(data.error);
            }
        } catch (error) {
            this.showAuthError('Network error. Please try again.');
        }
    }

    showAuthError(message) {
        const errorDiv = document.getElementById('authError');
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
        setTimeout(() => errorDiv.classList.add('hidden'), 5000);
    }

    showAuth() {
        document.getElementById('authModal').classList.remove('hidden');
        document.getElementById('appContainer').classList.add('hidden');
    }

    showApp() {
        document.getElementById('authModal').classList.add('hidden');
        document.getElementById('appContainer').classList.remove('hidden');
        this.updateUserProfile();
        this.loadUsers();
    }

    updateUserProfile() {
        document.getElementById('userAvatar').src = this.currentUser.avatar;
        document.getElementById('userName').textContent = this.currentUser.name;
        document.getElementById('userAvatarStatus').src = this.currentUser.avatar;
        document.getElementById('settingsAvatar').src = this.currentUser.avatar;
        document.getElementById('settingsName').value = this.currentUser.name;
        document.getElementById('settingsStatus').value = this.currentUser.status;
    }

    connectSocket() {
        this.socket = io();
        
        this.socket.emit('join', this.currentUser);
        
        this.socket.on('newMessage', (message) => {
            this.handleNewMessage(message);
        });
        
        this.socket.on('messageSent', (message) => {
            this.handleMessageSent(message);
        });
        
        this.socket.on('messageStatusUpdate', (data) => {
            this.handleMessageStatusUpdate(data);
        });
        
        this.socket.on('userTyping', (data) => {
            this.handleUserTyping(data);
        });
        
        this.socket.on('userStatusUpdate', (data) => {
            this.handleUserStatusUpdate(data);
        });
    }

    async loadUsers() {
        try {
            const token = localStorage.getItem('whatsapp_token');
            const response = await fetch('/api/users', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                this.users = await response.json();
                this.renderChatList();
            }
        } catch (error) {
            console.error('Error loading users:', error);
        }
    }

    renderChatList() {
        const chatList = document.getElementById('chatList');
        const emptyChatList = document.getElementById('emptyChatList');
        
        chatList.innerHTML = '';
        
        if (this.users.length === 0) {
            emptyChatList.classList.remove('hidden');
            return;
        }
        
        emptyChatList.classList.add('hidden');
        
        this.users.forEach(user => {
            const lastMessage = this.getLastMessage(user.id);
            const unreadCount = this.getUnreadCount(user.id);
            const isActive = this.activeChat && this.activeChat.id === user.id;
            
            const chatItem = document.createElement('div');
            chatItem.className = `chat-item ${isActive ? 'active' : ''}`;
            chatItem.onclick = () => this.openChat(user);
            
            chatItem.innerHTML = `
                <div class="flex items-center w-full">
                    <div class="relative flex-shrink-0">
                        <img src="${user.avatar}" alt="${user.name}" class="w-12 h-12 rounded-full object-cover">
                        ${user.isOnline ? `
                            <div class="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                        ` : ''}
                    </div>
                    <div class="ml-3 flex-1 min-w-0">
                        <div class="flex items-center justify-between mb-1">
                            <h3 class="font-medium text-gray-900 dark:text-white truncate text-base">${user.name}</h3>
                            <div class="flex items-center space-x-1">
                                ${lastMessage ? `
                                    <span class="text-xs text-gray-500 dark:text-gray-400">
                                        ${this.formatTime(lastMessage.timestamp)}
                                    </span>
                                ` : ''}
                                ${unreadCount > 0 ? `
                                    <span class="notification-badge text-xs">
                                        ${unreadCount > 99 ? '99+' : unreadCount}
                                    </span>
                                ` : ''}
                            </div>
                        </div>
                        <div class="flex items-center justify-between">
                            <div class="flex items-center flex-1 min-w-0">
                                ${lastMessage && lastMessage.senderId === this.currentUser.id ? `
                                    <i class="fas fa-check${lastMessage.status === 'read' ? '-double text-blue-500' : lastMessage.status === 'delivered' ? '-double text-gray-400' : ' text-gray-400'} text-xs mr-1 flex-shrink-0"></i>
                                ` : ''}
                                <p class="text-sm text-gray-600 dark:text-gray-400 truncate">
                                    ${lastMessage ? this.formatLastMessage(lastMessage) : user.status}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            chatList.appendChild(chatItem);
        });
    }

    openChat(user) {
        this.activeChat = user;
        this.showChatView();
        this.loadMessages(user.id);
        this.markMessagesAsRead(user.id);
        
        // Update chat header
        document.getElementById('chatAvatar').src = user.avatar;
        document.getElementById('chatName').textContent = user.name;
        this.updateChatStatus(user);
        
        // Show active chat, hide welcome screen
        document.getElementById('welcomeScreen').classList.add('hidden');
        document.getElementById('activeChat').classList.remove('hidden');
        
        // On mobile, hide sidebar and show chat
        if (window.innerWidth < 768) {
            document.getElementById('sidebar').classList.add('hidden');
            document.getElementById('chatArea').classList.remove('hidden');
        }
    }

    showChatView() {
        if (window.innerWidth < 768) {
            document.getElementById('sidebar').classList.add('hidden');
            document.getElementById('chatArea').classList.remove('hidden');
        }
    }

    showChatList() {
        if (window.innerWidth < 768) {
            document.getElementById('sidebar').classList.remove('hidden');
            document.getElementById('chatArea').classList.add('hidden');
        }
    }

    updateChatStatus(user) {
        const statusElement = document.getElementById('chatStatus');
        if (user.isOnline) {
            statusElement.textContent = 'Online';
            statusElement.className = 'text-sm text-green-500';
        } else {
            statusElement.textContent = `Last seen ${this.formatLastSeen(user.lastSeen)}`;
            statusElement.className = 'text-sm text-gray-500 dark:text-gray-400';
        }
    }

    async loadMessages(userId) {
        try {
            const token = localStorage.getItem('whatsapp_token');
            const response = await fetch(`/api/messages/${userId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                const messages = await response.json();
                this.messages.set(userId, messages);
                this.renderMessages();
            }
        } catch (error) {
            console.error('Error loading messages:', error);
        }
    }

    renderMessages() {
        if (!this.activeChat) return;
        
        const container = document.getElementById('messagesContainer');
        container.innerHTML = '';
        
        const messages = this.messages.get(this.activeChat.id) || [];
        
        messages.forEach(message => {
            const messageElement = this.createMessageElement(message);
            container.appendChild(messageElement);
        });
        
        this.scrollToBottom();
    }

    createMessageElement(message) {
        const isOwn = message.senderId === this.currentUser.id;
        const messageDiv = document.createElement('div');
        messageDiv.className = `flex ${isOwn ? 'justify-end' : 'justify-start'}`;
        
        let content = '';
        
        if (message.type === 'text') {
            content = this.linkifyText(this.escapeHtml(message.content));
        } else if (message.type === 'image') {
            content = `<img src="${message.file.url}" alt="Image" class="max-w-xs rounded-lg cursor-pointer" onclick="this.requestFullscreen()">`;
        } else if (message.type === 'file') {
            content = `
                <div class="flex items-center space-x-3 p-3 bg-gray-100 dark:bg-gray-700 rounded-lg">
                    <i class="fas fa-file text-2xl text-gray-500"></i>
                    <div>
                        <p class="font-medium">${message.file.originalName}</p>
                        <p class="text-sm text-gray-500">${this.formatFileSize(message.file.size)}</p>
                    </div>
                    <a href="${message.file.url}" download="${message.file.originalName}" class="text-whatsapp-green hover:text-whatsapp-green-dark">
                        <i class="fas fa-download"></i>
                    </a>
                </div>
            `;
        } else if (message.type === 'voice') {
            content = `
                <div class="voice-message">
                    <button class="voice-play-btn p-2 bg-whatsapp-green text-white rounded-full" onclick="this.playVoiceMessage('${message.file.url}')">
                        <i class="fas fa-play"></i>
                    </button>
                    <div class="voice-waveform"></div>
                    <span class="text-sm text-gray-500">${this.formatDuration(message.duration || 0)}</span>
                </div>
            `;
        }
        
        messageDiv.innerHTML = `
            <div class="message-bubble ${isOwn ? 'message-bubble-sent' : 'message-bubble-received'}">
                ${message.replyTo ? this.createReplyPreview(message.replyTo) : ''}
                <div class="message-content">${content}</div>
                <div class="message-time flex items-center justify-end space-x-1 mt-1">
                    <span>${this.formatTime(message.timestamp)}</span>
                    ${isOwn ? `<i class="fas fa-check${message.status === 'read' ? '-double text-blue-500' : message.status === 'delivered' ? '-double' : ''} text-xs"></i>` : ''}
                </div>
            </div>
        `;
        
        return messageDiv;
    }

    createReplyPreview(replyMessage) {
        return `
            <div class="reply-preview bg-gray-200 dark:bg-gray-600 p-2 rounded mb-2 border-l-4 border-whatsapp-green">
                <p class="text-sm font-medium text-gray-700 dark:text-gray-300">${replyMessage.senderName}</p>
                <p class="text-sm text-gray-600 dark:text-gray-400 truncate">${replyMessage.content}</p>
            </div>
        `;
    }

    sendMessage() {
        const input = document.getElementById('messageInput');
        const content = input.value.trim();
        
        if (!content || !this.activeChat) return;
        
        const message = {
            senderId: this.currentUser.id,
            receiverId: this.activeChat.id,
            content: content,
            type: 'text'
        };
        
        this.socket.emit('sendMessage', message);
        input.value = '';
        this.autoResizeTextarea(input);
    }

    handleMessageKeydown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            this.sendMessage();
        }
    }

    handleNewMessage(message) {
        // Add message to storage
        if (!this.messages.has(message.senderId)) {
            this.messages.set(message.senderId, []);
        }
        this.messages.get(message.senderId).push(message);
        
        // Update UI if it's the active chat
        if (this.activeChat && this.activeChat.id === message.senderId) {
            this.renderMessages();
        }
        
        // Show notification
        this.showNotification(message);
        
        // Update chat list
        this.renderChatList();
        
        // Mark as read if chat is active
        if (this.activeChat && this.activeChat.id === message.senderId) {
            this.markMessagesAsRead(message.senderId);
        }
    }

    handleMessageSent(message) {
        // Add message to storage
        if (!this.messages.has(message.receiverId)) {
            this.messages.set(message.receiverId, []);
        }
        this.messages.get(message.receiverId).push(message);
        
        // Update UI if it's the active chat
        if (this.activeChat && this.activeChat.id === message.receiverId) {
            this.renderMessages();
        }
        
        // Update chat list
        this.renderChatList();
    }

    handleMessageStatusUpdate(data) {
        // Update message status in storage and UI
        if (data.messageIds) {
            data.messageIds.forEach(messageId => {
                this.updateMessageStatus(messageId, data.status);
            });
        } else if (data.messageId) {
            this.updateMessageStatus(data.messageId, data.status);
        }
        
        // Re-render if it's the active chat
        if (this.activeChat) {
            this.renderMessages();
        }
    }

    updateMessageStatus(messageId, status) {
        this.messages.forEach(messageList => {
            const message = messageList.find(m => m.id === messageId);
            if (message) {
                message.status = status;
            }
        });
    }

    markMessagesAsRead(userId) {
        const messages = this.messages.get(userId) || [];
        const unreadMessages = messages.filter(m => m.senderId === userId && m.status !== 'read');
        
        if (unreadMessages.length > 0) {
            const messageIds = unreadMessages.map(m => m.id);
            this.socket.emit('messageRead', {
                messageIds,
                userId: this.currentUser.id,
                senderId: userId
            });
            
            // Update local status
            unreadMessages.forEach(m => m.status = 'read');
        }
    }

    handleTyping() {
        if (!this.activeChat) return;
        
        // Toggle send/voice button based on input content
        const input = document.getElementById('messageInput');
        const sendButton = document.getElementById('sendButton');
        const voiceButton = document.getElementById('voiceButton');
        
        if (input.value.trim()) {
            sendButton.classList.remove('hidden');
            voiceButton.classList.add('hidden');
        } else {
            sendButton.classList.add('hidden');
            voiceButton.classList.remove('hidden');
        }
        
        clearTimeout(this.typingTimeout);
        
        // Send typing indicator
        this.socket.emit('typing', {
            senderId: this.currentUser.id,
            receiverId: this.activeChat.id,
            isTyping: true
        });
        
        // Stop typing after 3 seconds of inactivity
        this.typingTimeout = setTimeout(() => {
            this.socket.emit('typing', {
                senderId: this.currentUser.id,
                receiverId: this.activeChat.id,
                isTyping: false
            });
        }, 3000);
    }

    handleUserTyping(data) {
        if (this.activeChat && this.activeChat.id === data.userId) {
            const typingIndicator = document.getElementById('typingIndicator');
            if (data.isTyping) {
                typingIndicator.classList.remove('hidden');
                this.scrollToBottom();
            } else {
                typingIndicator.classList.add('hidden');
            }
        }
    }

    handleUserStatusUpdate(data) {
        // Update user status in users list
        const user = this.users.find(u => u.id === data.userId);
        if (user) {
            user.isOnline = data.isOnline;
            user.lastSeen = data.lastSeen;
        }
        
        // Update active chat status
        if (this.activeChat && this.activeChat.id === data.userId) {
            this.activeChat.isOnline = data.isOnline;
            this.activeChat.lastSeen = data.lastSeen;
            this.updateChatStatus(this.activeChat);
        }
        
        // Update chat list
        this.renderChatList();
    }

    toggleAttachmentMenu() {
        const menu = document.getElementById('attachmentMenu');
        menu.classList.toggle('hidden');
    }

    toggleHeaderDropdown() {
        const dropdown = document.getElementById('headerDropdown');
        dropdown.classList.toggle('hidden');
    }

    openNewChatDialog() {
        // Hide dropdown first
        document.getElementById('headerDropdown').classList.add('hidden');
        // Open search to find contacts
        this.toggleSearch();
    }

    openNewGroupDialog() {
        // Hide dropdown first
        document.getElementById('headerDropdown').classList.add('hidden');
        // Placeholder for group creation
        alert('Group creation feature coming soon!');
    }

    openFileDialog() {
        document.getElementById('fileInput').click();
        // Hide attachment menu
        document.getElementById('attachmentMenu').classList.add('hidden');
    }

    async handleFileSelect(e) {
        const files = Array.from(e.target.files);
        
        for (const file of files) {
            await this.uploadAndSendFile(file);
        }
        
        e.target.value = ''; // Reset file input
    }

    async uploadAndSendFile(file) {
        if (!this.activeChat) return;
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const token = localStorage.getItem('whatsapp_token');
            const response = await fetch('/api/upload', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });
            
            if (response.ok) {
                const fileData = await response.json();
                
                const message = {
                    senderId: this.currentUser.id,
                    receiverId: this.activeChat.id,
                    content: file.name,
                    type: file.type.startsWith('image/') ? 'image' : 'file',
                    file: fileData
                };
                
                this.socket.emit('sendMessage', message);
            }
        } catch (error) {
            console.error('Error uploading file:', error);
        }
    }

    toggleEmojiPicker() {
        const picker = document.getElementById('emojiPicker');
        picker.classList.toggle('show');
    }

    handleEmojiClick(e) {
        if (e.target.classList.contains('emoji') || (e.target.textContent && /\p{Emoji}/u.test(e.target.textContent))) {
            const emoji = e.target.textContent;
            const input = document.getElementById('messageInput');
            input.value += emoji;
            input.focus();
            this.toggleEmojiPicker();
        }
    }

    async startVoiceRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaRecorder = new MediaRecorder(stream);
            this.recordingData = [];
            
            this.mediaRecorder.ondataavailable = (e) => {
                this.recordingData.push(e.data);
            };
            
            this.mediaRecorder.onstop = () => {
                this.processVoiceRecording();
            };
            
            this.mediaRecorder.start();
            this.recordingStartTime = Date.now();
            
            document.getElementById('voiceModal').classList.remove('hidden');
            this.updateRecordingTime();
            
        } catch (error) {
            console.error('Error starting voice recording:', error);
        }
    }

    updateRecordingTime() {
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
            const minutes = Math.floor(elapsed / 60);
            const seconds = elapsed % 60;
            document.getElementById('recordingTime').textContent = 
                `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            setTimeout(() => this.updateRecordingTime(), 1000);
        }
    }

    stopVoiceRecording() {
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
            this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }
    }

    cancelVoiceRecording() {
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
            this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }
        this.recordingData = [];
        document.getElementById('voiceModal').classList.add('hidden');
    }

    async processVoiceRecording() {
        const audioBlob = new Blob(this.recordingData, { type: 'audio/webm' });
        const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
        
        // Convert to file and upload
        const file = new File([audioBlob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const token = localStorage.getItem('whatsapp_token');
            const response = await fetch('/api/upload', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });
            
            if (response.ok) {
                const fileData = await response.json();
                
                const message = {
                    senderId: this.currentUser.id,
                    receiverId: this.activeChat.id,
                    content: 'Voice message',
                    type: 'voice',
                    file: fileData,
                    duration: duration
                };
                
                this.socket.emit('sendMessage', message);
            }
        } catch (error) {
            console.error('Error uploading voice message:', error);
        }
        
        document.getElementById('voiceModal').classList.add('hidden');
    }

    toggleSearch() {
        const searchContainer = document.getElementById('searchContainer');
        searchContainer.classList.toggle('hidden');
        
        if (!searchContainer.classList.contains('hidden')) {
            document.getElementById('searchInput').focus();
        }
    }

    searchContacts(query) {
        const items = document.querySelectorAll('#chatList .sidebar-item');
        
        items.forEach(item => {
            const name = item.querySelector('h3').textContent.toLowerCase();
            const isVisible = name.includes(query.toLowerCase());
            item.style.display = isVisible ? 'flex' : 'none';
        });
    }

    openSettings() {
        document.getElementById('settingsModal').classList.remove('hidden');
    }

    closeSettings() {
        document.getElementById('settingsModal').classList.add('hidden');
    }

    async saveSettings() {
        const name = document.getElementById('settingsName').value;
        const status = document.getElementById('settingsStatus').value;
        
        try {
            const token = localStorage.getItem('whatsapp_token');
            const response = await fetch('/api/profile', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ name, status })
            });
            
            if (response.ok) {
                const data = await response.json();
                this.currentUser = data.user;
                localStorage.setItem('whatsapp_user', JSON.stringify(data.user));
                this.updateUserProfile();
                this.closeSettings();
            }
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    setupTheme() {
        const savedTheme = localStorage.getItem('whatsapp_theme');
        if (savedTheme === 'dark') {
            document.documentElement.classList.add('dark');
            this.updateThemeToggle(true);
        }
    }

    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('whatsapp_theme', isDark ? 'dark' : 'light');
        this.updateThemeToggle(isDark);
    }

    updateThemeToggle(isDark) {
        const toggles = document.querySelectorAll('#themeToggle i, #settingsThemeToggle div');
        toggles.forEach(toggle => {
            if (toggle.tagName === 'I') {
                toggle.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
            } else {
                toggle.style.transform = isDark ? 'translateX(24px)' : 'translateX(0)';
            }
        });
    }

    toggleNotifications() {
        this.notificationsEnabled = !this.notificationsEnabled;
        const toggle = document.querySelector('#notificationsToggle div');
        toggle.style.transform = this.notificationsEnabled ? 'translateX(24px)' : 'translateX(0)';
    }

    async requestNotificationPermission() {
        if ('Notification' in window && Notification.permission === 'default') {
            await Notification.requestPermission();
        }
    }

    showNotification(message) {
        if (!this.notificationsEnabled || document.hasFocus()) return;
        
        const sender = this.users.find(u => u.id === message.senderId);
        if (!sender) return;
        
        // Browser notification
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`${sender.name}`, {
                body: message.content,
                icon: sender.avatar,
                tag: message.senderId
            });
        }
        
        // In-app notification
        const popup = document.getElementById('notificationPopup');
        document.getElementById('notifAvatar').src = sender.avatar;
        document.getElementById('notifName').textContent = sender.name;
        document.getElementById('notifMessage').textContent = message.content;
        
        popup.classList.add('show');
        setTimeout(() => popup.classList.remove('show'), 5000);
    }

    hideNotification() {
        document.getElementById('notificationPopup').classList.remove('show');
    }

    logout() {
        localStorage.removeItem('whatsapp_token');
        localStorage.removeItem('whatsapp_user');
        if (this.socket) {
            this.socket.disconnect();
        }
        location.reload();
    }

    // Utility functions
    getLastMessage(userId) {
        const messages = this.messages.get(userId) || [];
        return messages[messages.length - 1];
    }

    getUnreadCount(userId) {
        const messages = this.messages.get(userId) || [];
        return messages.filter(m => m.senderId === userId && m.status !== 'read').length;
    }

    formatLastMessage(message) {
        if (message.type === 'image') return '📷 Photo';
        if (message.type === 'file') return '📎 File';
        if (message.type === 'voice') return '🎤 Voice message';
        return message.content;
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        
        if (date.toDateString() === now.toDateString()) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } else {
            return date.toLocaleDateString();
        }
    }

    formatLastSeen(lastSeen) {
        const date = new Date(lastSeen);
        const now = new Date();
        const diffInMinutes = Math.floor((now - date) / (1000 * 60));
        
        if (diffInMinutes < 1) return 'just now';
        if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
        if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
        return date.toLocaleDateString();
    }

    formatFileSize(bytes) {
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        if (bytes === 0) return '0 Bytes';
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
    }

    formatDuration(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    linkifyText(text) {
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        return text.replace(urlRegex, '<a href="$1" target="_blank" class="text-blue-500 underline">$1</a>');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    autoResizeTextarea(textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }

    scrollToBottom() {
        const container = document.getElementById('messagesContainer');
        container.scrollTop = container.scrollHeight;
    }

    handleOutsideClick(e) {
        // Close emoji picker if clicked outside
        const emojiPicker = document.getElementById('emojiPicker');
        const emojiButton = document.getElementById('emojiButton');
        
        if (!emojiPicker.contains(e.target) && !emojiButton.contains(e.target)) {
            emojiPicker.classList.remove('show');
        }
    }

    playVoiceMessage(url) {
        const audio = new Audio(url);
        audio.play();
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new WhatsAppClone();
});
