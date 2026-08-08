-- WhatsApp Clone Database Setup
-- Run this SQL to create the database and tables

CREATE DATABASE IF NOT EXISTS whatsapp_clone CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE whatsapp_clone;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    avatar TEXT,
    status VARCHAR(255) DEFAULT 'Available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Chats table
CREATE TABLE IF NOT EXISTS chats (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    avatar TEXT,
    status VARCHAR(50) DEFAULT 'offline',
    last_message TEXT,
    last_message_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    unread_count INT DEFAULT 0,
    is_pinned BOOLEAN DEFAULT FALSE,
    is_group BOOLEAN DEFAULT FALSE,
    is_muted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id VARCHAR(50) PRIMARY KEY,
    chat_id VARCHAR(50) NOT NULL,
    sender_id VARCHAR(50) NOT NULL,
    content TEXT,
    message_type VARCHAR(20) DEFAULT 'text',
    file_type VARCHAR(20),
    file_name VARCHAR(255),
    file_size BIGINT,
    file_data LONGTEXT,  -- Base64 encoded file data
    audio_data LONGTEXT, -- Base64 encoded audio data
    duration VARCHAR(10),
    mime_type VARCHAR(100),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    accuracy FLOAT,
    contact_name VARCHAR(100),
    contact_phone VARCHAR(20),
    poll_question TEXT,
    poll_options JSON,
    gif_query VARCHAR(100),
    gif_emoji VARCHAR(10),
    status VARCHAR(20) DEFAULT 'sent',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_chat_timestamp (chat_id, timestamp),
    INDEX idx_sender (sender_id),
    INDEX idx_timestamp (timestamp)
);

-- Chat participants (for group chats)
CREATE TABLE IF NOT EXISTS chat_participants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chat_id VARCHAR(50) NOT NULL,
    user_id VARCHAR(50) NOT NULL,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_participant (chat_id, user_id)
);

-- Insert default user
INSERT IGNORE INTO users (id, name, avatar, status) VALUES 
('user_default', 'You', 'https://ui-avatars.com/api/?name=You&background=25D366&color=fff&size=80', 'Available');

-- Insert default chats
INSERT IGNORE INTO chats (id, name, avatar, status, last_message, last_message_time, unread_count, is_pinned, is_group) VALUES 
('chat1', 'Alice Smith', 'https://ui-avatars.com/api/?name=Alice+Smith&background=FF6B6B&color=fff&size=80', 'online', 'Hey! How are you doing? 😊', NOW() - INTERVAL 5 MINUTE, 2, TRUE, FALSE),
('chat2', 'Bob Johnson', 'https://ui-avatars.com/api/?name=Bob+Johnson&background=4ECDC4&color=fff&size=80', 'away', 'Can we meet tomorrow?', NOW() - INTERVAL 1 HOUR, 0, FALSE, FALSE),
('chat3', 'Family Group', 'https://ui-avatars.com/api/?name=Family+Group&background=45B7D1&color=fff&size=80', 'group', 'Mom: Don\'t forget dinner on Sunday! 🍽️', NOW() - INTERVAL 1 DAY, 5, FALSE, TRUE),
('chat4', 'Work Team', 'https://ui-avatars.com/api/?name=Work+Team&background=96CEB4&color=fff&size=80', 'group', 'Sarah: Meeting at 3 PM 📅', NOW() - INTERVAL 2 HOUR, 0, FALSE, TRUE);

-- Insert default messages for chat1
INSERT IGNORE INTO messages (id, chat_id, sender_id, content, message_type, status, timestamp) VALUES 
('msg1', 'chat1', 'chat1', 'Hey! How was your weekend? 😊', 'text', 'read', NOW() - INTERVAL 1 DAY),
('msg2', 'chat1', 'user_default', 'It was great! Went hiking and had a BBQ with friends. How about yours?', 'text', 'read', NOW() - INTERVAL 23 HOUR),
('msg3', 'chat1', 'chat1', 'Sounds amazing! I stayed home and binge-watched Netflix 📺', 'text', 'read', NOW() - INTERVAL 22 HOUR),
('msg4', 'chat1', 'chat1', 'Hey! How are you doing? 😊', 'text', 'delivered', NOW() - INTERVAL 5 MINUTE);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_messages_chat_time ON messages(chat_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_chats_updated ON chats(updated_at DESC);

-- Show success message
SELECT 'Database setup completed successfully!' as status;
