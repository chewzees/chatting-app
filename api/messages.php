<?php
require_once '../database/config.php';

setupCORS();

$db = Database::getInstance();
$method = $_SERVER['REQUEST_METHOD'];
$user = requireAuth();

try {
    switch ($method) {
        case 'GET':
            $chatId = $_GET['chat_id'] ?? null;
            if (!$chatId) {
                ApiResponse::error('Chat ID is required', 400);
            }

            if (!userCanAccessChat($user['id'], $chatId)) {
                ApiResponse::error('Forbidden', 403);
            }

            $limit = (int)($_GET['limit'] ?? 50);
            $offset = (int)($_GET['offset'] ?? 0);

            $messages = $db->fetchAll("
                SELECT
                    id, chat_id, sender_id, content,
                    message_type AS type, file_type, file_name, file_size,
                    file_data, file_url, audio_data, duration, mime_type,
                    latitude, longitude, accuracy,
                    contact_name, contact_phone,
                    poll_question, poll_options, gif_query, gif_emoji,
                    reply_to, status, timestamp
                FROM messages
                WHERE chat_id = ?
                ORDER BY timestamp ASC
                LIMIT ? OFFSET ?
            ", [$chatId, $limit, $offset]);

            foreach ($messages as &$message) {
                if ($message['poll_options']) {
                    $message['poll_options'] = json_decode($message['poll_options'], true);
                }

                if ($message['file_url']) {
                    $message['fileUrl'] = $message['file_url'];
                } elseif ($message['file_data']) {
                    $message['fileUrl'] = $message['file_data'];
                    $message['fileData'] = $message['file_data'];
                }

                if ($message['file_data'] || $message['file_url']) {
                    $message['fileType'] = $message['file_type'];
                    $message['fileName'] = $message['file_name'];
                    $message['fileSize'] = (int)$message['file_size'];
                }

                if ($message['audio_data']) {
                    $message['audioUrl'] = $message['audio_data'];
                    $message['audioData'] = $message['audio_data'];
                    $message['mimeType'] = $message['mime_type'];
                }

                $message['timestamp'] = date('c', strtotime($message['timestamp']));
            }

            ApiResponse::success($messages, 'Messages retrieved successfully');
            break;

        case 'POST':
            $data = getJsonInput();
            validateRequired($data, ['id', 'chat_id', 'content']);

            if (!userCanAccessChat($user['id'], $data['chat_id'])) {
                ApiResponse::error('Forbidden', 403);
            }

            $senderId = $data['sender_id'] ?? $user['id'];
            $fileUrl = $data['fileUrl'] ?? $data['file_url'] ?? null;
            $fileData = $data['fileData'] ?? $data['file_data'] ?? null;

            $messageData = [
                $data['id'],
                $data['chat_id'],
                $senderId,
                $data['content'],
                $data['type'] ?? 'text',
                $data['fileType'] ?? $data['file_type'] ?? null,
                $data['fileName'] ?? $data['file_name'] ?? null,
                $data['fileSize'] ?? $data['file_size'] ?? null,
                $fileData,
                $fileUrl,
                $data['audioUrl'] ?? $data['audioData'] ?? $data['audio_data'] ?? null,
                $data['duration'] ?? null,
                $data['mimeType'] ?? $data['mime_type'] ?? null,
                $data['latitude'] ?? null,
                $data['longitude'] ?? null,
                $data['accuracy'] ?? null,
                $data['contactName'] ?? $data['contact_name'] ?? null,
                $data['contactPhone'] ?? $data['contact_phone'] ?? null,
                $data['pollQuestion'] ?? $data['poll_question'] ?? null,
                !empty($data['pollOptions']) ? json_encode($data['pollOptions']) : null,
                $data['gifQuery'] ?? $data['gif_query'] ?? null,
                $data['gifEmoji'] ?? $data['gif_emoji'] ?? null,
                $data['reply_to'] ?? $data['replyTo'] ?? null,
                $data['status'] ?? 'sent',
            ];

            $db->query("
                INSERT INTO messages (
                    id, chat_id, sender_id, content, message_type,
                    file_type, file_name, file_size, file_data, file_url, audio_data,
                    duration, mime_type, latitude, longitude, accuracy,
                    contact_name, contact_phone, poll_question, poll_options,
                    gif_query, gif_emoji, reply_to, status, timestamp
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW()
                )
            ", $messageData);

            $preview = $data['content'];
            if (($data['type'] ?? 'text') !== 'text') {
                $preview = '[' . ($data['type'] ?? 'media') . ']';
            }

            $db->query(
                'UPDATE chats SET last_message = ?, last_message_time = NOW() WHERE id = ?',
                [$preview, $data['chat_id']]
            );

            ApiResponse::success(['id' => $data['id']], 'Message sent successfully');
            break;

        case 'PUT':
            $data = getJsonInput();
            validateRequired($data, ['id']);

            $msg = $db->fetchOne('SELECT chat_id FROM messages WHERE id = ?', [$data['id']]);
            if (!$msg || !userCanAccessChat($user['id'], $msg['chat_id'])) {
                ApiResponse::error('Forbidden', 403);
            }

            $updateFields = [];
            $params = [];
            $allowedFields = ['content', 'status', 'poll_options'];

            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateFields[] = "$field = ?";
                    $params[] = ($field === 'poll_options') ? json_encode($data[$field]) : $data[$field];
                }
            }

            if (!empty($updateFields)) {
                $params[] = $data['id'];
                $sql = 'UPDATE messages SET ' . implode(', ', $updateFields) . ' WHERE id = ?';
                $db->query($sql, $params);
            }

            ApiResponse::success(null, 'Message updated successfully');
            break;

        case 'DELETE':
            $messageId = $_GET['id'] ?? null;
            if (!$messageId) {
                ApiResponse::error('Message ID is required', 400);
            }

            $msg = $db->fetchOne('SELECT chat_id, sender_id FROM messages WHERE id = ?', [$messageId]);
            if (!$msg || !userCanAccessChat($user['id'], $msg['chat_id'])) {
                ApiResponse::error('Forbidden', 403);
            }

            $db->query('DELETE FROM messages WHERE id = ?', [$messageId]);
            ApiResponse::success(null, 'Message deleted successfully');
            break;

        default:
            ApiResponse::error('Method not allowed', 405);
    }
} catch (Exception $e) {
    error_log('Messages API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
