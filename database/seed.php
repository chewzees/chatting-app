<?php
/**
 * Seed demo users and a DM chat.
 * CLI: php database/seed.php
 * Web: /database/seed.php (dev only)
 */

require_once __DIR__ . '/config.php';

function tryAlter($db, $sql) {
    try {
        $db->query($sql);
        return true;
    } catch (Exception $e) {
        return false;
    }
}

/**
 * @param callable|null $log Optional logger fn(string $msg): void
 */
function runSeed($log = null) {
    $log = $log ?? function ($msg) {};

    $db = Database::getInstance();

    $log('Applying schema patches...');

    $alters = [
        "ALTER TABLE users ADD COLUMN username VARCHAR(50) NULL UNIQUE AFTER id",
        "ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL AFTER username",
        "ALTER TABLE users ADD COLUMN phone VARCHAR(30) NULL AFTER status",
        "ALTER TABLE users ADD COLUMN last_seen TIMESTAMP NULL DEFAULT NULL AFTER phone",
        "ALTER TABLE users ADD COLUMN is_online TINYINT(1) NOT NULL DEFAULT 0 AFTER last_seen",
        "ALTER TABLE users ADD COLUMN auth_token VARCHAR(128) NULL AFTER is_online",
        "ALTER TABLE users ADD COLUMN privacy_json JSON NULL AFTER auth_token",
        "ALTER TABLE messages ADD COLUMN file_url VARCHAR(500) NULL AFTER file_data",
        "ALTER TABLE messages ADD COLUMN reply_to VARCHAR(50) NULL AFTER status",
    ];

    foreach ($alters as $sql) {
        tryAlter($db, $sql);
    }

    tryAlter($db, "CREATE TABLE IF NOT EXISTS statuses (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    tryAlter($db, "CREATE TABLE IF NOT EXISTS status_views (
        id INT AUTO_INCREMENT PRIMARY KEY,
        status_id VARCHAR(50) NOT NULL,
        viewer_id VARCHAR(50) NOT NULL,
        viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_status_view (status_id, viewer_id),
        INDEX idx_status_views_status (status_id),
        INDEX idx_status_views_viewer (viewer_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    $demoPassword = hashPassword('demo');

    $demos = [
        [
            'id' => 'user_demo1',
            'username' => 'demo1',
            'name' => 'Demo User One',
            'avatar' => 'https://ui-avatars.com/api/?name=Demo+One&background=25D366&color=fff&size=80',
        ],
        [
            'id' => 'user_demo2',
            'username' => 'demo2',
            'name' => 'Demo User Two',
            'avatar' => 'https://ui-avatars.com/api/?name=Demo+Two&background=128C7E&color=fff&size=80',
        ],
    ];

    foreach ($demos as $demo) {
        $existing = $db->fetchOne('SELECT id FROM users WHERE username = ? OR id = ?', [$demo['username'], $demo['id']]);
        if ($existing) {
            // Keep existing avatar / auth_token so profile photos survive re-seed
            $db->query(
                'UPDATE users SET username = ?, password_hash = ?, name = ?, status = ? WHERE id = ?',
                [$demo['username'], $demoPassword, $demo['name'], 'Available', $existing['id']]
            );
            $log("Updated user: {$demo['username']}");
        } else {
            $db->query(
                'INSERT INTO users (id, username, password_hash, name, avatar, status) VALUES (?, ?, ?, ?, ?, ?)',
                [$demo['id'], $demo['username'], $demoPassword, $demo['name'], $demo['avatar'], 'Available']
            );
            $log("Created user: {$demo['username']}");
        }
    }

    $chatId = 'dm_demo1_demo2';
    $chat = $db->fetchOne('SELECT id FROM chats WHERE id = ?', [$chatId]);
    if (!$chat) {
        $db->query(
            'INSERT INTO chats (id, name, avatar, status, last_message, last_message_time, is_group) VALUES (?, ?, ?, ?, ?, NOW(), 0)',
            [
                $chatId,
                'Demo User Two',
                $demos[1]['avatar'],
                'offline',
                'Say hi!',
            ]
        );
        $log("Created DM chat: $chatId");
    } else {
        $log("DM chat already exists: $chatId");
    }

    foreach (['user_demo1', 'user_demo2'] as $uid) {
        $part = $db->fetchOne(
            'SELECT id FROM chat_participants WHERE chat_id = ? AND user_id = ?',
            [$chatId, $uid]
        );
        if (!$part) {
            $db->query(
                'INSERT INTO chat_participants (chat_id, user_id) VALUES (?, ?)',
                [$chatId, $uid]
            );
        }
    }
    $log('Ensured chat participants for demo DM.');
    $log('Seed complete. Demo credentials: demo1/demo and demo2/demo');
}

if (php_sapi_name() === 'cli' || (isset($_SERVER['SCRIPT_FILENAME']) && realpath($_SERVER['SCRIPT_FILENAME']) === realpath(__FILE__))) {
    $isCli = (php_sapi_name() === 'cli');
    if (!$isCli) {
        header('Content-Type: text/plain; charset=utf-8');
    }

    try {
        runSeed(function ($msg) use ($isCli) {
            echo $msg . ($isCli ? PHP_EOL : "\n");
        });
    } catch (Exception $e) {
        echo 'Seed failed: ' . $e->getMessage() . ($isCli ? PHP_EOL : "\n");
        if (!$isCli) {
            http_response_code(500);
        }
        exit(1);
    }
}
