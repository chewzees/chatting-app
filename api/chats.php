<?php
require_once '../database/config.php';

setupCORS();

$db = Database::getInstance();
$method = $_SERVER['REQUEST_METHOD'];
$user = requireAuth();

try {
    switch ($method) {
        case 'GET':
            $hasParticipants = $db->fetchOne('SELECT COUNT(*) AS cnt FROM chat_participants');
            $useParticipantFilter = $hasParticipants && (int)$hasParticipants['cnt'] > 0;

            if ($useParticipantFilter) {
                $chats = $db->fetchAll("
                    SELECT
                        c.id, c.name, c.avatar, c.status, c.last_message, c.last_message_time,
                        c.unread_count, c.is_pinned, c.is_group, c.is_muted, c.updated_at
                    FROM chats c
                    INNER JOIN chat_participants cp ON cp.chat_id = c.id
                    WHERE cp.user_id = ?
                    ORDER BY c.is_pinned DESC, c.last_message_time DESC
                ", [$user['id']]);
            } else {
                $chats = $db->fetchAll("
                    SELECT
                        id, name, avatar, status, last_message, last_message_time,
                        unread_count, is_pinned, is_group, is_muted, updated_at
                    FROM chats
                    ORDER BY is_pinned DESC, last_message_time DESC
                ");
            }

            foreach ($chats as &$chat) {
                $chat['is_pinned'] = (bool)$chat['is_pinned'];
                $chat['is_group'] = (bool)$chat['is_group'];
                $chat['is_muted'] = (bool)$chat['is_muted'];
                $chat['unread_count'] = (int)$chat['unread_count'];
                $chat['isTyping'] = false;

                $participants = $db->fetchAll("
                    SELECT u.id, u.username, u.name, u.avatar, u.is_online, u.last_seen
                    FROM chat_participants cp
                    INNER JOIN users u ON u.id = cp.user_id
                    WHERE cp.chat_id = ?
                ", [$chat['id']]);
                foreach ($participants as &$p) {
                    $p['is_online'] = (bool)$p['is_online'];
                }
                $chat['participants'] = $participants;
            }

            ApiResponse::success($chats, 'Chats retrieved successfully');
            break;

        case 'POST':
            $data = getJsonInput();
            $action = $data['action'] ?? 'create';

            if ($action === 'start_dm') {
                validateRequired($data, ['user_id']);

                $otherId = $data['user_id'];
                if ($otherId === $user['id']) {
                    ApiResponse::error('Cannot start DM with yourself', 400);
                }

                $other = $db->fetchOne('SELECT id, name, avatar FROM users WHERE id = ?', [$otherId]);
                if (!$other) {
                    ApiResponse::error('User not found', 404);
                }

                $existing = $db->fetchOne("
                    SELECT c.id FROM chats c
                    INNER JOIN chat_participants cp1 ON cp1.chat_id = c.id AND cp1.user_id = ?
                    INNER JOIN chat_participants cp2 ON cp2.chat_id = c.id AND cp2.user_id = ?
                    WHERE c.is_group = 0
                    LIMIT 1
                ", [$user['id'], $otherId]);

                if ($existing) {
                    ApiResponse::success(['id' => $existing['id'], 'existing' => true], 'DM already exists');
                }

                $chatId = generateId('dm_');
                $db->query(
                    'INSERT INTO chats (id, name, avatar, status, last_message, last_message_time, is_group)
                     VALUES (?, ?, ?, ?, ?, NOW(), 0)',
                    [
                        $chatId,
                        $other['name'],
                        $other['avatar'],
                        'offline',
                        'Chat started',
                    ]
                );

                $db->query('INSERT INTO chat_participants (chat_id, user_id) VALUES (?, ?)', [$chatId, $user['id']]);
                $db->query('INSERT INTO chat_participants (chat_id, user_id) VALUES (?, ?)', [$chatId, $otherId]);

                ApiResponse::success(['id' => $chatId, 'existing' => false], 'DM created');
            }

            validateRequired($data, ['id', 'name']);

            $db->query(
                'INSERT INTO chats (id, name, avatar, status, is_group, last_message, last_message_time)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())',
                [
                    $data['id'],
                    $data['name'],
                    $data['avatar'] ?? 'https://ui-avatars.com/api/?name=' . urlencode($data['name']) . '&background=25D366&color=fff&size=80',
                    $data['status'] ?? 'offline',
                    $data['is_group'] ?? false,
                    $data['last_message'] ?? 'Chat created',
                ]
            );

            $db->query(
                'INSERT IGNORE INTO chat_participants (chat_id, user_id) VALUES (?, ?)',
                [$data['id'], $user['id']]
            );

            if (!empty($data['participant_ids']) && is_array($data['participant_ids'])) {
                foreach ($data['participant_ids'] as $pid) {
                    $db->query(
                        'INSERT IGNORE INTO chat_participants (chat_id, user_id) VALUES (?, ?)',
                        [$data['id'], $pid]
                    );
                }
            }

            ApiResponse::success(['id' => $data['id']], 'Chat created successfully');
            break;

        case 'PUT':
            $data = getJsonInput();
            validateRequired($data, ['id']);

            if (!userCanAccessChat($user['id'], $data['id'])) {
                ApiResponse::error('Forbidden', 403);
            }

            $updateFields = [];
            $params = [];
            $allowedFields = ['name', 'avatar', 'status', 'last_message', 'unread_count', 'is_pinned', 'is_muted'];

            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateFields[] = "$field = ?";
                    $params[] = $data[$field];
                }
            }

            if (!empty($updateFields)) {
                $updateFields[] = 'last_message_time = NOW()';
                $params[] = $data['id'];
                $sql = 'UPDATE chats SET ' . implode(', ', $updateFields) . ' WHERE id = ?';
                $db->query($sql, $params);
            }

            ApiResponse::success(null, 'Chat updated successfully');
            break;

        case 'DELETE':
            $chatId = $_GET['id'] ?? null;
            if (!$chatId) {
                ApiResponse::error('Chat ID is required', 400);
            }

            if (!userCanAccessChat($user['id'], $chatId)) {
                ApiResponse::error('Forbidden', 403);
            }

            $db->query('DELETE FROM chats WHERE id = ?', [$chatId]);
            ApiResponse::success(null, 'Chat deleted successfully');
            break;

        default:
            ApiResponse::error('Method not allowed', 405);
    }
} catch (Exception $e) {
    error_log('Chats API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
