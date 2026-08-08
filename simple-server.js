// Simple HTTP server for environments without full Node.js setup
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3001;

// MIME types
const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.wav': 'audio/wav',
    '.mp4': 'video/mp4',
    '.woff': 'application/font-woff',
    '.ttf': 'application/font-ttf',
    '.eot': 'application/vnd.ms-fontobject',
    '.otf': 'application/font-otf',
    '.wasm': 'application/wasm'
};

// Simple in-memory storage
let users = [
    {
        id: '1',
        username: 'demo1',
        password: 'demo', // In real app, this would be hashed
        name: 'Demo User 1',
        avatar: 'https://ui-avatars.com/api/?name=Demo+User+1&background=25D366&color=fff',
        status: 'Hey there! I am using WhatsApp.',
        lastSeen: new Date(),
        isOnline: false
    },
    {
        id: '2',
        username: 'demo2',
        password: 'demo',
        name: 'Demo User 2',
        avatar: 'https://ui-avatars.com/api/?name=Demo+User+2&background=128C7E&color=fff',
        status: 'Available for chat!',
        lastSeen: new Date(),
        isOnline: false
    }
];

let messages = [];

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // API Routes
    if (pathname.startsWith('/api/')) {
        handleApiRequest(req, res, pathname, method);
        return;
    }

    // Static file serving
    let filePath = pathname === '/' ? '/index.html' : pathname;
    filePath = path.join(__dirname, filePath);

    // Check if file exists
    fs.access(filePath, fs.constants.F_OK, (err) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }

        // Get file extension
        const extname = String(path.extname(filePath)).toLowerCase();
        const contentType = mimeTypes[extname] || 'application/octet-stream';

        // Read and serve file
        fs.readFile(filePath, (error, content) => {
            if (error) {
                res.writeHead(500);
                res.end('Error: ' + error.code);
            } else {
                res.writeHead(200, { 'Content-Type': contentType });
                res.end(content, 'utf-8');
            }
        });
    });
});

function handleApiRequest(req, res, pathname, method) {
    let body = '';
    
    req.on('data', chunk => {
        body += chunk.toString();
    });
    
    req.on('end', () => {
        try {
            const data = body ? JSON.parse(body) : {};
            
            if (pathname === '/api/login' && method === 'POST') {
                const { username, password } = data;
                const user = users.find(u => u.username === username && u.password === password);
                
                if (user) {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({
                        token: 'simple-token-' + user.id,
                        user: {
                            id: user.id,
                            username: user.username,
                            name: user.name,
                            avatar: user.avatar,
                            status: user.status
                        }
                    }));
                } else {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid credentials' }));
                }
            }
            else if (pathname === '/api/register' && method === 'POST') {
                const { username, password, name } = data;
                
                if (users.find(u => u.username === username)) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Username already exists' }));
                    return;
                }
                
                const user = {
                    id: (users.length + 1).toString(),
                    username,
                    password,
                    name,
                    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=25D366&color=fff`,
                    status: 'Hey there! I am using WhatsApp.',
                    lastSeen: new Date(),
                    isOnline: false
                };
                
                users.push(user);
                
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    token: 'simple-token-' + user.id,
                    user: {
                        id: user.id,
                        username: user.username,
                        name: user.name,
                        avatar: user.avatar,
                        status: user.status
                    }
                }));
            }
            else if (pathname === '/api/users' && method === 'GET') {
                const userList = users.map(u => ({
                    id: u.id,
                    username: u.username,
                    name: u.name,
                    avatar: u.avatar,
                    status: u.status,
                    lastSeen: u.lastSeen,
                    isOnline: u.isOnline
                }));
                
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify(userList));
            }
            else if (pathname.startsWith('/api/messages/') && method === 'GET') {
                const userId = pathname.split('/')[3];
                // Return empty messages for demo
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify([]));
            }
            else {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'API endpoint not found' }));
            }
        } catch (error) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
        }
    });
}

server.listen(PORT, () => {
    console.log(`\n🚀 WhatsApp Clone server running at:`);
    console.log(`   http://localhost:${PORT}`);
    console.log(`\n📱 Demo accounts:`);
    console.log(`   Username: demo1, Password: demo`);
    console.log(`   Username: demo2, Password: demo`);
    console.log(`\n💡 Note: This is a simple server for demo purposes.`);
    console.log(`   For full features, install Node.js and run: npm install && npm run dev`);
    console.log(`\n🛑 Press Ctrl+C to stop the server\n`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down server...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n👋 Shutting down server...');
    process.exit(0);
});
