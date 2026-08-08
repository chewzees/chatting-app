<?php
require_once '../database/config.php';

setupCORS();

$db = Database::getInstance();
$method = $_SERVER['REQUEST_METHOD'];
$user = requireAuth();

try {
    switch ($method) {
        case 'GET':
            // Active statuses from contacts (shared chats) + own
            $rows = $db->fetchAll("
                SELECT DISTINCT s.id, s.user_id, s.content, s.media_url, s.media_type, s.background,
                       s.created_at, s.expires_at,
                       u.name AS user_name, u.avatar AS user_avatar
                FROM statuses s
                INNER JOIN users u ON u.id = s.user_id
                WHERE s.expires_at > NOW()
                  AND (
                    s.user_id = ?
                    OR s.user_id IN (
                        SELECT DISTINCT cp2.user_id
                        FROM chat_participants cp1
                        INNER JOIN chat_participants cp2 ON cp1.chat_id = cp2.chat_id
                        WHERE cp1.user_id = ? AND cp2.user_id != ?
                    )
                    OR (
                        NOT EXISTS (SELECT 1 FROM chat_participants LIMIT 1)
                        AND s.user_id != ?
                    )
                  )
                ORDER BY s.created_at DESC
            ", [$user['id'], $user['id'], $user['id'], $user['id']]);

            foreach ($rows as &$row) {
                $views = $db->fetchAll(
                    'SELECT viewer_id, viewed_at FROM status_views WHERE status_id = ?',
                    [$row['id']]
                );
                $row['views'] = $views;
                $row['view_count'] = count($views);
                $row['viewed_by_me'] = (bool)$db->fetchOne(
                    'SELECT id FROM status_views WHERE status_id = ? AND viewer_id = ?',
                    [$row['id'], $user['id']]
                );
            }

            ApiResponse::success($rows, 'Statuses retrieved');
            break;

        case 'POST':
            $data = getJsonInput();
            $action = $data['action'] ?? 'create';

            if ($action === 'view') {
                validateRequired($data, ['status_id']);
                $status = $db->fetchOne(
                    'SELECT id FROM statuses WHERE id = ? AND expires_at > NOW()',
                    [$data['status_id']]
                );
                if (!$status) {
                    ApiResponse::error('Status not found or expired', 404);
                }

                $existing = $db->fetchOne(
                    'SELECT id FROM status_views WHERE status_id = ? AND viewer_id = ?',
                    [$data['status_id'], $user['id']]
                );
                if (!$existing) {
                    $db->query(
                        'INSERT INTO status_views (status_id, viewer_id) VALUES (?, ?)',
                        [$data['status_id'], $user['id']]
                    );
                }

                ApiResponse::success(null, 'Status marked as viewed');
            }

            // Create status
            if (empty($data['content']) && empty($data['media_url'])) {
                ApiResponse::error('content or media_url is required', 400);
            }

            $statusId = generateId('status_');
            $expiresAt = date('Y-m-d H:i:s', time() + 86400);

            $db->query(
                'INSERT INTO statuses (id, user_id, content, media_url, media_type, background, expires_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)',
                [
                    $statusId,
                    $user['id'],
                    $data['content'] ?? null,
                    $data['media_url'] ?? null,
                    $data['media_type'] ?? null,
                    $data['background'] ?? null,
                    $expiresAt,
                ]
            );

            ApiResponse::success(['id' => $statusId, 'expires_at' => $expiresAt], 'Status created');
            break;

        case 'DELETE':
            $statusId = $_GET['id'] ?? null;
            if (!$statusId) {
                ApiResponse::error('Status ID is required', 400);
            }

            $status = $db->fetchOne('SELECT user_id FROM statuses WHERE id = ?', [$statusId]);
            if (!$status) {
                ApiResponse::error('Status not found', 404);
            }
            if ($status['user_id'] !== $user['id']) {
                ApiResponse::error('Forbidden', 403);
            }

            $db->query('DELETE FROM statuses WHERE id = ?', [$statusId]);
            ApiResponse::success(null, 'Status deleted');
            break;

        default:
            ApiResponse::error('Method not allowed', 405);
    }
} catch (Exception $e) {
    error_log('Statuses API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
