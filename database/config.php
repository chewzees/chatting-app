<?php
/**
 * Database Configuration for WhatsApp Clone
 *
 * IMPORTANT: Update DB_* settings to match your MySQL setup.
 *
 * APP_BASE is intentionally empty (relative paths). The frontend auto-detects
 * the deployment path from window.location. API endpoints use relative `api/`.
 *
 * file_url: messages may store a relative path (e.g. uploads/2026/07/photo.jpg)
 * returned by api/upload.php. Prepend APP_BASE or the detected base URL when
 * rendering in the browser.
 */

// Database configuration
define('DB_HOST', 'localhost');
define('DB_NAME', 'whatsapp_clone');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

// App path prefix (empty = relative). Frontend auto-detects full URL.
define('APP_BASE', '');

// Auth token lifetime in seconds (30 days)
define('AUTH_TOKEN_TTL', 60 * 60 * 24 * 30);

// CORS — use * for dev; set your domain in production
define('CORS_ORIGIN', '*');

/**
 * Derive application base path from SCRIPT_NAME (e.g. /everything%20that%20work/Chatting%20app).
 */
function getAppBasePath() {
    if (defined('APP_BASE') && APP_BASE !== '') {
        return rtrim(APP_BASE, '/');
    }

    $script = $_SERVER['SCRIPT_NAME'] ?? '';
    if ($script === '') {
        return '';
    }

    // api/foo.php -> strip /api/foo.php; database/seed.php -> strip /database/seed.php
    $base = preg_replace('#/(api|database)/[^/]+$#', '', $script);
    if ($base === $script) {
        $base = dirname($script);
    }
    if ($base === '/' || $base === '\\') {
        return '';
    }

    return rtrim($base, '/');
}

/**
 * Computed API base URL path (trailing slash).
 */
function getApiBaseUrl() {
    $prefix = getAppBasePath();
    return ($prefix !== '' ? $prefix : '') . '/api/';
}

/**
 * Database Connection Class
 */
class Database {
    private static $instance = null;
    private $connection;

    private function __construct() {
        try {
            $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=' . DB_CHARSET;
            $options = [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::MYSQL_ATTR_INIT_COMMAND => 'SET NAMES ' . DB_CHARSET,
            ];

            $this->connection = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $e) {
            error_log('Database connection failed: ' . $e->getMessage());
            throw new Exception('Database connection failed');
        }
    }

    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function getConnection() {
        return $this->connection;
    }

    public function query($sql, $params = []) {
        try {
            $stmt = $this->connection->prepare($sql);
            $stmt->execute($params);
            return $stmt;
        } catch (PDOException $e) {
            error_log('Database query failed: ' . $e->getMessage());
            throw new Exception('Database query failed');
        }
    }

    public function fetchAll($sql, $params = []) {
        return $this->query($sql, $params)->fetchAll();
    }

    public function fetchOne($sql, $params = []) {
        return $this->query($sql, $params)->fetch();
    }

    public function lastInsertId() {
        return $this->connection->lastInsertId();
    }
}

/**
 * API Response Helper
 */
class ApiResponse {
    public static function success($data = null, $message = 'Success') {
        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => $message,
            'data' => $data,
            'timestamp' => date('c'),
        ]);
        exit;
    }

    public static function error($message = 'An error occurred', $code = 400) {
        http_response_code($code);
        echo json_encode([
            'success' => false,
            'message' => $message,
            'timestamp' => date('c'),
        ]);
        exit;
    }
}

/**
 * CORS and Headers Setup
 */
function setupCORS() {
    header('Content-Type: application/json');
    header('Access-Control-Allow-Origin: ' . CORS_ORIGIN);
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Auth-Token');
    header('Access-Control-Allow-Credentials: true');

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit;
    }
}

/**
 * Get JSON input data
 */
function getJsonInput() {
    $input = file_get_contents('php://input');
    $decoded = json_decode($input, true);
    return is_array($decoded) ? $decoded : [];
}

/**
 * Validate required fields
 */
function validateRequired($data, $fields) {
    foreach ($fields as $field) {
        if (!isset($data[$field]) || (is_string($data[$field]) && trim($data[$field]) === '')) {
            ApiResponse::error("Field '$field' is required", 400);
        }
    }
}

/**
 * Password helpers
 */
function hashPassword($password) {
    return password_hash($password, PASSWORD_DEFAULT);
}

function verifyPassword($password, $hash) {
    if ($hash === null || $hash === '') {
        return false;
    }
    return password_verify($password, $hash);
}

/**
 * Extract bearer token from Authorization header or ?token=
 */
function getBearerToken() {
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? $_SERVER['HTTP_X_AUTH_TOKEN']
        ?? '';

    // Some Apache setups only expose the token via apache_request_headers()
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $key => $value) {
            if (strcasecmp($key, 'Authorization') === 0 || strcasecmp($key, 'X-Auth-Token') === 0) {
                $header = $value;
                break;
            }
        }
    }

    if (preg_match('/Bearer\s+(\S+)/i', $header, $matches)) {
        return $matches[1];
    }
    if ($header !== '' && !preg_match('/^\s*Bearer\s+/i', $header)) {
        // Raw token in X-Auth-Token
        return trim($header);
    }
    if (!empty($_GET['token'])) {
        return $_GET['token'];
    }
    if (!empty($_POST['token'])) {
        return $_POST['token'];
    }
    return null;
}

/**
 * Create and persist auth token for user
 */
function createAuthToken($userId) {
    $db = Database::getInstance();
    $token = bin2hex(random_bytes(32));
    $db->query(
        'UPDATE users SET auth_token = ?, is_online = 1, last_seen = NOW(), updated_at = NOW() WHERE id = ?',
        [$token, $userId]
    );
    return $token;
}

/**
 * Clear auth token (logout)
 */
function clearAuthToken($userId) {
    $db = Database::getInstance();
    $db->query(
        'UPDATE users SET auth_token = NULL, is_online = 0, last_seen = NOW(), updated_at = NOW() WHERE id = ?',
        [$userId]
    );
}

/**
 * Get authenticated user row or null
 */
function getAuthUser() {
    static $cached = false;
    static $user = null;

    if ($cached) {
        return $user;
    }
    $cached = true;

    $token = getBearerToken();
    if (!$token) {
        return null;
    }

    $db = Database::getInstance();
    $row = $db->fetchOne(
        'SELECT id, username, name, avatar, status, phone, last_seen, is_online, privacy_json, created_at, updated_at
         FROM users WHERE auth_token = ?',
        [$token]
    );

    if ($row) {
        $db->query('UPDATE users SET last_seen = NOW(), is_online = 1 WHERE id = ?', [$row['id']]);
        $row['is_online'] = true;
        if (!empty($row['privacy_json'])) {
            $row['privacy'] = json_decode($row['privacy_json'], true);
        }
    }

    $user = $row ?: null;
    return $user;
}

/**
 * Require authentication or exit 401
 */
function requireAuth() {
    $user = getAuthUser();
    if (!$user) {
        ApiResponse::error('Authentication required', 401);
    }
    return $user;
}

/**
 * Sanitize user object for API responses
 */
function publicUser($user) {
    if (!$user) {
        return null;
    }
    unset($user['auth_token'], $user['password_hash']);
    if (isset($user['is_online'])) {
        $user['is_online'] = (bool)$user['is_online'];
    }
    return $user;
}

/**
 * Check whether chat_participants table has rows for a chat
 */
function chatHasParticipants($chatId) {
    $db = Database::getInstance();
    $row = $db->fetchOne(
        'SELECT COUNT(*) AS cnt FROM chat_participants WHERE chat_id = ?',
        [$chatId]
    );
    return $row && (int)$row['cnt'] > 0;
}

/**
 * Ensure user is participant in chat (or chat has no participants yet — backward compat)
 */
function userCanAccessChat($userId, $chatId) {
    $db = Database::getInstance();
    if (!chatHasParticipants($chatId)) {
        return true;
    }
    $row = $db->fetchOne(
        'SELECT id FROM chat_participants WHERE chat_id = ? AND user_id = ?',
        [$chatId, $userId]
    );
    return (bool)$row;
}

/**
 * Generate a unique string id
 */
function generateId($prefix = '') {
    return $prefix . uniqid('', true);
}
