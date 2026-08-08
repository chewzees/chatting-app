<?php
require_once '../database/config.php';

setupCORS();

$db = Database::getInstance();
$method = $_SERVER['REQUEST_METHOD'];

/**
 * Ensure demo users exist on first auth request (password: demo)
 */
function ensureDemoUsers($db) {
    $count = $db->fetchOne('SELECT COUNT(*) AS cnt FROM users WHERE username IN (?, ?)', ['demo1', 'demo2']);
    if ($count && (int)$count['cnt'] >= 2) {
        return;
    }

    require_once dirname(__DIR__) . '/database/seed.php';
    runSeed();
}

try {
    ensureDemoUsers($db);

    if ($method === 'GET') {
        $action = $_GET['action'] ?? 'me';
        if ($action === 'me') {
            $user = requireAuth();
            ApiResponse::success(publicUser($user), 'Authenticated user');
        }
        ApiResponse::error('Unknown action', 400);
    }

    if ($method !== 'POST') {
        ApiResponse::error('Method not allowed', 405);
    }

    $data = getJsonInput();
    $action = $data['action'] ?? $_GET['action'] ?? '';

    switch ($action) {
        case 'register':
            validateRequired($data, ['username', 'password', 'name']);

            $username = trim($data['username']);
            if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $username)) {
                ApiResponse::error('Username must be 3-30 alphanumeric characters', 400);
            }

            $existing = $db->fetchOne('SELECT id FROM users WHERE username = ?', [$username]);
            if ($existing) {
                ApiResponse::error('Username already taken', 409);
            }

            $userId = generateId('user_');
            $avatar = $data['avatar'] ?? 'https://ui-avatars.com/api/?name=' . urlencode($data['name']) . '&background=25D366&color=fff&size=80';

            $db->query(
                'INSERT INTO users (id, username, password_hash, name, avatar, status, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [
                    $userId,
                    $username,
                    hashPassword($data['password']),
                    trim($data['name']),
                    $avatar,
                    $data['status'] ?? 'Available',
                    $data['phone'] ?? null,
                ]
            );

            $token = createAuthToken($userId);
            $user = $db->fetchOne(
                'SELECT id, username, name, avatar, status, phone, last_seen, is_online, created_at FROM users WHERE id = ?',
                [$userId]
            );
            $user['is_online'] = true;

            ApiResponse::success([
                'token' => $token,
                'user' => publicUser($user),
            ], 'Registration successful');
            break;

        case 'login':
            validateRequired($data, ['username', 'password']);

            $user = $db->fetchOne(
                'SELECT id, username, name, avatar, status, phone, password_hash, last_seen, is_online, created_at FROM users WHERE username = ?',
                [trim($data['username'])]
            );

            if (!$user || !verifyPassword($data['password'], $user['password_hash'])) {
                ApiResponse::error('Invalid username or password', 401);
            }

            $token = createAuthToken($user['id']);
            unset($user['password_hash']);
            $user['is_online'] = true;

            ApiResponse::success([
                'token' => $token,
                'user' => publicUser($user),
            ], 'Login successful');
            break;

        case 'logout':
            $user = requireAuth();
            clearAuthToken($user['id']);
            ApiResponse::success(null, 'Logged out');
            break;

        case 'me':
            $user = requireAuth();
            ApiResponse::success(publicUser($user), 'Authenticated user');
            break;

        default:
            ApiResponse::error('Unknown action. Use register, login, logout, or me.', 400);
    }
} catch (Exception $e) {
    error_log('Auth API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
