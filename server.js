const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('dist'));
app.use('/uploads', express.static('uploads'));

// Create uploads directory if it doesn't exist
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: function (req, file, cb) {
    // Accept images, documents, and audio files
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|mp3|wav|ogg|m4a|webm/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images, documents, and audio files are allowed'));
    }
  }
});

// In-memory storage (replace with database in production)
let users = [];
let messages = [];
let groups = [];
let activeUsers = new Map();

// JWT Secret (use environment variable in production)
const JWT_SECRET = 'your-secret-key';

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.sendStatus(401);
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// Routes
app.post('/api/register', async (req, res) => {
  try {
    const { username, password, name, avatar } = req.body;
    
    // Check if user already exists
    if (users.find(u => u.username === username)) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user
    const user = {
      id: uuidv4(),
      username,
      password: hashedPassword,
      name,
      avatar: avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=25D366&color=fff`,
      status: 'Hey there! I am using WhatsApp.',
      lastSeen: new Date(),
      isOnline: false
    };
    
    users.push(user);
    
    // Generate token
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);
    
    res.json({ 
      token, 
      user: { 
        id: user.id, 
        username: user.username, 
        name: user.name, 
        avatar: user.avatar,
        status: user.status
      } 
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // Find user
    const user = users.find(u => u.username === username);
    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }
    
    // Check password
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }
    
    // Generate token
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);
    
    res.json({ 
      token, 
      user: { 
        id: user.id, 
        username: user.username, 
        name: user.name, 
        avatar: user.avatar,
        status: user.status
      } 
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/users', authenticateToken, (req, res) => {
  const userList = users
    .filter(u => u.id !== req.user.id)
    .map(u => ({
      id: u.id,
      username: u.username,
      name: u.name,
      avatar: u.avatar,
      status: u.status,
      lastSeen: u.lastSeen,
      isOnline: activeUsers.has(u.id)
    }));
  
  res.json(userList);
});

app.get('/api/messages/:userId', authenticateToken, (req, res) => {
  const { userId } = req.params;
  const conversationMessages = messages.filter(msg => 
    (msg.senderId === req.user.id && msg.receiverId === userId) ||
    (msg.senderId === userId && msg.receiverId === req.user.id)
  ).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  
  res.json(conversationMessages);
});

app.post('/api/upload', authenticateToken, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  res.json({
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimetype: req.file.mimetype,
    size: req.file.size,
    url: `/uploads/${req.file.filename}`
  });
});

app.put('/api/profile', authenticateToken, (req, res) => {
  const { name, status, avatar } = req.body;
  const user = users.find(u => u.id === req.user.id);
  
  if (user) {
    if (name) user.name = name;
    if (status) user.status = status;
    if (avatar) user.avatar = avatar;
    
    res.json({ 
      user: { 
        id: user.id, 
        username: user.username, 
        name: user.name, 
        avatar: user.avatar,
        status: user.status
      } 
    });
  } else {
    res.status(404).json({ error: 'User not found' });
  }
});

// Group management routes
app.post('/api/groups', authenticateToken, (req, res) => {
  try {
    const { name, description, participants } = req.body;
    
    const group = {
      id: uuidv4(),
      name,
      description: description || '',
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=075E54&color=fff`,
      participants: [req.user.id, ...participants],
      admins: [req.user.id],
      createdBy: req.user.id,
      createdAt: new Date(),
      type: 'group'
    };
    
    groups.push(group);
    
    res.json(group);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/groups', authenticateToken, (req, res) => {
  const userGroups = groups.filter(g => g.participants.includes(req.user.id));
  res.json(userGroups);
});

app.get('/api/groups/:groupId', authenticateToken, (req, res) => {
  const { groupId } = req.params;
  const group = groups.find(g => g.id === groupId && g.participants.includes(req.user.id));
  
  if (group) {
    res.json(group);
  } else {
    res.status(404).json({ error: 'Group not found' });
  }
});

app.put('/api/groups/:groupId', authenticateToken, (req, res) => {
  const { groupId } = req.params;
  const { name, description, avatar } = req.body;
  const group = groups.find(g => g.id === groupId);
  
  if (!group) {
    return res.status(404).json({ error: 'Group not found' });
  }
  
  if (!group.admins.includes(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized' });
  }
  
  if (name) group.name = name;
  if (description !== undefined) group.description = description;
  if (avatar) group.avatar = avatar;
  
  res.json(group);
});

app.post('/api/groups/:groupId/participants', authenticateToken, (req, res) => {
  const { groupId } = req.params;
  const { participantIds } = req.body;
  const group = groups.find(g => g.id === groupId);
  
  if (!group) {
    return res.status(404).json({ error: 'Group not found' });
  }
  
  if (!group.admins.includes(req.user.id)) {
    return res.status(403).json({ error: 'Not authorized' });
  }
  
  participantIds.forEach(participantId => {
    if (!group.participants.includes(participantId)) {
      group.participants.push(participantId);
    }
  });
  
  res.json(group);
});

app.delete('/api/groups/:groupId/participants/:participantId', authenticateToken, (req, res) => {
  const { groupId, participantId } = req.params;
  const group = groups.find(g => g.id === groupId);
  
  if (!group) {
    return res.status(404).json({ error: 'Group not found' });
  }
  
  if (!group.admins.includes(req.user.id) && participantId !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized' });
  }
  
  group.participants = group.participants.filter(id => id !== participantId);
  group.admins = group.admins.filter(id => id !== participantId);
  
  res.json(group);
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  
  socket.on('join', (userData) => {
    const uid = userData.userId || userData.id;
    socket.userId = uid;
    if (uid) activeUsers.set(uid, socket.id);
    
    // Update user online status
    const user = users.find(u => u.id === uid);
    if (user) {
      user.isOnline = true;
      user.lastSeen = new Date();
    }
    
    // Broadcast user online status
    socket.broadcast.emit('userStatusUpdate', {
      userId: uid,
      isOnline: true,
      lastSeen: new Date()
    });
  });

  // Bridge for enhanced HTML upgrade-layer
  socket.on('message', (messageData) => {
    const payload = {
      ...messageData,
      id: messageData.id || uuidv4(),
      timestamp: messageData.timestamp || new Date(),
      chat_id: messageData.chat_id || messageData.chatId,
      sender_id: messageData.sender_id || messageData.senderId || socket.userId
    };
    messages.push(payload);

    // Fan-out to everyone else in the same chat room
    if (payload.chat_id) {
      socket.to('chat:' + payload.chat_id).emit('message', payload);
    }
    // Also try direct delivery via activeUsers map for peer ids
    for (const [uid, sid] of activeUsers.entries()) {
      if (uid !== socket.userId) {
        io.to(sid).emit('message', payload);
      }
    }
  });

  socket.on('call:offer', (data) => {
    const sid = activeUsers.get(data.to);
    if (sid) io.to(sid).emit('call:offer', data);
  });
  socket.on('call:answer', (data) => {
    const sid = activeUsers.get(data.to);
    if (sid) io.to(sid).emit('call:answer', data);
  });
  socket.on('call:ice', (data) => {
    const sid = activeUsers.get(data.to);
    if (sid) io.to(sid).emit('call:ice', data);
  });
  socket.on('call:end', (data) => {
    const sid = activeUsers.get(data.to);
    if (sid) io.to(sid).emit('call:end', data);
  });
  
  socket.on('sendMessage', (messageData) => {
    const message = {
      id: uuidv4(),
      senderId: messageData.senderId,
      receiverId: messageData.receiverId,
      groupId: messageData.groupId || null,
      content: messageData.content,
      type: messageData.type || 'text',
      timestamp: new Date(),
      status: 'sent',
      replyTo: messageData.replyTo || null,
      file: messageData.file || null
    };
    
    messages.push(message);
    
    if (messageData.groupId) {
      // Handle group message
      const group = groups.find(g => g.id === messageData.groupId);
      if (group && group.participants.includes(messageData.senderId)) {
        // Send to all group participants except sender
        group.participants.forEach(participantId => {
          if (participantId !== messageData.senderId) {
            const participantSocketId = activeUsers.get(participantId);
            if (participantSocketId) {
              io.to(participantSocketId).emit('newMessage', message);
            }
          }
        });
        
        // Mark as delivered for group
        message.status = 'delivered';
        socket.emit('messageStatusUpdate', {
          messageId: message.id,
          status: 'delivered'
        });
      }
    } else {
      // Handle direct message
      const receiverSocketId = activeUsers.get(messageData.receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('newMessage', message);
        
        // Mark as delivered
        message.status = 'delivered';
        socket.emit('messageStatusUpdate', {
          messageId: message.id,
          status: 'delivered'
        });
      }
    }
    
    // Confirm to sender
    socket.emit('messageSent', message);
  });
  
  socket.on('messageRead', (data) => {
    const { messageIds, userId } = data;
    
    // Update message status to read
    messageIds.forEach(messageId => {
      const message = messages.find(m => m.id === messageId);
      if (message && message.receiverId === userId) {
        message.status = 'read';
      }
    });
    
    // Notify sender
    const senderSocketId = activeUsers.get(data.senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('messageStatusUpdate', {
        messageIds,
        status: 'read'
      });
    }
  });
  
  socket.on('typing', (data) => {
    const receiverSocketId = activeUsers.get(data.receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('userTyping', {
        userId: data.senderId,
        isTyping: data.isTyping
      });
    }
  });
  
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    
    if (socket.userId) {
      activeUsers.delete(socket.userId);
      
      // Update user offline status
      const user = users.find(u => u.id === socket.userId);
      if (user) {
        user.isOnline = false;
        user.lastSeen = new Date();
      }
      
      // Broadcast user offline status
      socket.broadcast.emit('userStatusUpdate', {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date()
      });
    }
  });
});

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
