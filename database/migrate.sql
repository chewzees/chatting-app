-- WhatsApp Clone — additive migrations (safe to re-run where noted)
-- Run: mysql -u root whatsapp_clone < database/migrate.sql
-- Demo passwords are seeded via database/seed.php or api/auth.php (password: demo)

USE whatsapp_clone;

-- Users: auth & profile columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(50) NULL UNIQUE AFTER id;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL AFTER username;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30) NULL AFTER status;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen TIMESTAMP NULL DEFAULT NULL AFTER phone;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_online TINYINT(1) NOT NULL DEFAULT 0 AFTER last_seen;
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_token VARCHAR(128) NULL AFTER is_online;
ALTER TABLE users ADD COLUMN IF NOT EXISTS privacy_json JSON NULL AFTER auth_token;

-- Messages: file URL and reply support
-- file_url holds relative path from upload.php (e.g. uploads/2026/07/file.jpg)
ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_url VARCHAR(500) NULL AFTER file_data;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS reply_to VARCHAR(50) NULL AFTER status;

-- Status stories (24h expiry). expires_at is NULL-able for MariaDB compatibility;
-- app sets it to created_at + 24 hours on insert.
CREATE TABLE IF NOT EXISTS statuses (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    content TEXT,
    media_url TEXT NULL,
    media_type VARCHAR(50) NULL,
    background VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL DEFAULT NULL,
    INDEX idx_status_user (user_id),
    INDEX idx_status_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS status_views (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status_id VARCHAR(50) NOT NULL,
    viewer_id VARCHAR(50) NOT NULL,
    viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_status_view (status_id, viewer_id),
    INDEX idx_status_views_status (status_id),
    INDEX idx_status_views_viewer (viewer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Index for auth lookups
CREATE INDEX IF NOT EXISTS idx_users_auth_token ON users(auth_token);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

SELECT 'Migration completed. Run database/seed.php for demo users (demo1/demo, demo2/demo).' AS status;
