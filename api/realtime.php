<?php
require_once '../database/config.php';

setupCORS();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    ApiResponse::error('Method not allowed', 405);
}

$user = requireAuth();
$db = Database::getInstance();

try {
    $since = $_GET['since'] ?? date('c', time() - 60);
    $chatId = $_GET['chat_id'] ?? null;
    $timeout = isset($_GET['timeout']) ? (int)$_GET['timeout'] : 25;
    $timeout = max(0, min(30, $timeout));
    $sinceSql = date('Y-m-d H:i:s', strtotime($since));
    $deadline = time() + max(0, $timeout);

    do {
        if ($chatId) {
            if (!userCanAccessChat($user['id'], $chatId)) {
                ApiResponse::error('Forbidden', 403);
            }
            $messages = $db->fetchAll("
                SELECT
                    m.id, m.chat_id, m.sender_id, m.content,
                    m.message_type AS type, m.file_type, m.file_name, m.file_size,
                    m.file_data, m.file_url, m.audio_data, m.duration, m.mime_type,
                    m.reply_to, m.status, m.timestamp
                FROM messages m
                WHERE m.timestamp > ? AND m.chat_id = ?
                ORDER BY m.timestamp ASC
                LIMIT 100
            ", [$sinceSql, $chatId]);
        } else {
            $messages = $db->fetchAll("
                SELECT
                    m.id, m.chat_id, m.sender_id, m.content,
                    m.message_type AS type, m.file_type, m.file_name, m.file_size,
                    m.file_data, m.file_url, m.audio_data, m.duration, m.mime_type,
                    m.reply_to, m.status, m.timestamp
                FROM messages m
                WHERE m.timestamp > ?
                  AND (
                    NOT EXISTS (SELECT 1 FROM chat_participants cp0 WHERE cp0.chat_id = m.chat_id LIMIT 1)
                    OR EXISTS (
                        SELECT 1 FROM chat_participants cp
                        WHERE cp.chat_id = m.chat_id AND cp.user_id = ?
                    )
                  )
                ORDER BY m.timestamp ASC
                LIMIT 100
            ", [$sinceSql, $user['id']]);
        }

        foreach ($messages as &$message) {
            if ($message['file_url']) {
                $message['fileUrl'] = $message['file_url'];
            } elseif ($message['file_data']) {
                $message['fileUrl'] = $message['file_data'];
            }
            if ($message['audio_data']) {
                $message['audioUrl'] = $message['audio_data'];
            }
            $message['timestamp'] = date('c', strtotime($message['timestamp']));
        }

        $onlineUsers = $db->fetchAll("
            SELECT id, username, name, avatar, last_seen, is_online
            FROM users
            WHERE is_online = 1 OR last_seen >= NOW() - INTERVAL 5 MINUTE
            ORDER BY name ASC
        ");
        foreach ($onlineUsers as &$ou) {
            $ou['is_online'] = (bool)$ou['is_online'];
            $ou = publicUser($ou);
        }

        if (!empty($messages) || time() >= $deadline) {
            ApiResponse::success([
                'messages' => $messages,
                'online_users' => $onlineUsers,
                'since' => $since,
                'server_time' => date('c'),
            ], empty($messages) ? 'No new messages' : 'New messages');
        }

        sleep(1);
    } while (time() < $deadline);

    ApiResponse::success([
        'messages' => [],
        'online_users' => $onlineUsers ?? [],
        'since' => $since,
        'server_time' => date('c'),
    ], 'No new messages');
} catch (Exception $e) {
    error_log('Realtime API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
