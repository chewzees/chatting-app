<?php
require_once '../database/config.php';

setupCORS();

$db = Database::getInstance();
$method = $_SERVER['REQUEST_METHOD'];

try {
    switch ($method) {
        case 'GET':
            $authUser = getAuthUser();
            $userId = $_GET['id'] ?? null;
            $search = $_GET['search'] ?? null;

            $selectFields = 'id, username, name, avatar, status, phone, last_seen, is_online, created_at, updated_at';

            if ($userId) {
                $row = $db->fetchOne("SELECT $selectFields FROM users WHERE id = ?", [$userId]);
                if (!$row) {
                    ApiResponse::error('User not found', 404);
                }
                $row['is_online'] = (bool)$row['is_online'];
                ApiResponse::success(publicUser($row), 'User retrieved successfully');
            }

            if ($search) {
                requireAuth();
                $users = $db->fetchAll("
                    SELECT $selectFields FROM users
                    WHERE username LIKE ? OR name LIKE ?
                    ORDER BY name ASC
                    LIMIT 50
                ", ['%' . $search . '%', '%' . $search . '%']);
            } elseif ($authUser) {
                $users = $db->fetchAll("
                    SELECT $selectFields FROM users
                    ORDER BY name ASC
                ");
            } else {
                $users = $db->fetchAll("
                    SELECT id, name, avatar, status, created_at, updated_at FROM users
                    ORDER BY name ASC
                ");
            }

            foreach ($users as &$u) {
                if (isset($u['is_online'])) {
                    $u['is_online'] = (bool)$u['is_online'];
                }
                $u = publicUser($u);
            }

            ApiResponse::success($users, 'Users retrieved successfully');
            break;

        case 'POST':
            $currentUser = requireAuth();
            $data = getJsonInput();

            if (!empty($data['action']) && $data['action'] === 'update_profile') {
                $updateFields = [];
                $params = [];
                $allowed = ['name', 'avatar', 'status', 'phone', 'privacy_json'];

                foreach ($allowed as $field) {
                    if (isset($data[$field])) {
                        $updateFields[] = "$field = ?";
                        $params[] = is_array($data[$field]) ? json_encode($data[$field]) : $data[$field];
                    }
                }

                if (!empty($updateFields)) {
                    $updateFields[] = 'updated_at = NOW()';
                    $params[] = $currentUser['id'];
                    $db->query('UPDATE users SET ' . implode(', ', $updateFields) . ' WHERE id = ?', $params);
                }

                $updated = $db->fetchOne(
                    'SELECT id, username, name, avatar, status, phone, last_seen, is_online, privacy_json, created_at, updated_at FROM users WHERE id = ?',
                    [$currentUser['id']]
                );
                $updated['is_online'] = (bool)$updated['is_online'];
                ApiResponse::success(publicUser($updated), 'Profile updated');
            }

            validateRequired($data, ['id', 'name']);

            $existingUser = $db->fetchOne('SELECT id FROM users WHERE id = ?', [$data['id']]);

            if ($existingUser) {
                if ($existingUser['id'] !== $currentUser['id']) {
                    ApiResponse::error('Forbidden', 403);
                }
                $db->query(
                    'UPDATE users SET name = ?, avatar = ?, status = ?, updated_at = NOW() WHERE id = ?',
                    [
                        $data['name'],
                        $data['avatar'] ?? 'https://ui-avatars.com/api/?name=' . urlencode($data['name']) . '&background=25D366&color=fff&size=80',
                        $data['status'] ?? 'Available',
                        $data['id'],
                    ]
                );
                ApiResponse::success(['id' => $data['id']], 'User updated successfully');
            }

            $db->query(
                'INSERT INTO users (id, name, avatar, status) VALUES (?, ?, ?, ?)',
                [
                    $data['id'],
                    $data['name'],
                    $data['avatar'] ?? 'https://ui-avatars.com/api/?name=' . urlencode($data['name']) . '&background=25D366&color=fff&size=80',
                    $data['status'] ?? 'Available',
                ]
            );
            ApiResponse::success(['id' => $data['id']], 'User created successfully');
            break;

        case 'PUT':
            $currentUser = requireAuth();
            $data = getJsonInput();
            validateRequired($data, ['id']);

            if ($data['id'] !== $currentUser['id']) {
                ApiResponse::error('Forbidden', 403);
            }

            $updateFields = [];
            $params = [];
            $allowedFields = ['name', 'avatar', 'status', 'phone', 'privacy_json'];

            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateFields[] = "$field = ?";
                    $params[] = is_array($data[$field]) ? json_encode($data[$field]) : $data[$field];
                }
            }

            if (!empty($updateFields)) {
                $updateFields[] = 'updated_at = NOW()';
                $params[] = $data['id'];
                $sql = 'UPDATE users SET ' . implode(', ', $updateFields) . ' WHERE id = ?';
                $db->query($sql, $params);
            }

            ApiResponse::success(null, 'User updated successfully');
            break;

        case 'DELETE':
            $currentUser = requireAuth();
            $userId = $_GET['id'] ?? null;
            if (!$userId) {
                ApiResponse::error('User ID is required', 400);
            }
            if ($userId !== $currentUser['id']) {
                ApiResponse::error('Forbidden', 403);
            }

            clearAuthToken($userId);
            $db->query('DELETE FROM users WHERE id = ?', [$userId]);
            ApiResponse::success(null, 'User deleted successfully');
            break;

        default:
            ApiResponse::error('Method not allowed', 405);
    }
} catch (Exception $e) {
    error_log('Users API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
