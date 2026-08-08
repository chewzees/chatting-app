<?php
require_once '../database/config.php';

setupCORS();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    ApiResponse::error('Method not allowed', 405);
}

$user = requireAuth();
$db = Database::getInstance();

try {
    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        $code = $_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE;
        $messages = [
            UPLOAD_ERR_INI_SIZE => 'File exceeds server limit',
            UPLOAD_ERR_FORM_SIZE => 'File exceeds form limit',
            UPLOAD_ERR_PARTIAL => 'File partially uploaded',
            UPLOAD_ERR_NO_FILE => 'No file uploaded',
        ];
        ApiResponse::error($messages[$code] ?? 'Upload failed', 400);
    }

    $file = $_FILES['file'];
    $maxBytes = 25 * 1024 * 1024;

    if ($file['size'] > $maxBytes) {
        ApiResponse::error('File exceeds 25MB limit', 400);
    }

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);

    $allowed = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
        'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/aac',
        'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
    ];

    $allowedExt = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'mp3', 'wav', 'ogg', 'webm', 'm4a', 'aac',
        'mp4', 'mov', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt'];

    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    if (!in_array($mime, $allowed, true) && !in_array($ext, $allowedExt, true)) {
        ApiResponse::error('File type not allowed', 400);
    }

    $year = date('Y');
    $month = date('m');
    $uploadDir = dirname(__DIR__) . "/uploads/$year/$month";

    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    $safeName = preg_replace('/[^a-zA-Z0-9._-]/', '_', pathinfo($file['name'], PATHINFO_FILENAME));
    $filename = $safeName . '_' . uniqid() . ($ext ? ".$ext" : '');
    $dest = "$uploadDir/$filename";

    if (!move_uploaded_file($file['tmp_name'], $dest)) {
        ApiResponse::error('Failed to save file', 500);
    }

    $relativeUrl = "uploads/$year/$month/$filename";

    ApiResponse::success([
        'url' => $relativeUrl,
        'name' => $file['name'],
        'size' => (int)$file['size'],
        'mime' => $mime,
    ], 'File uploaded');
} catch (Exception $e) {
    error_log('Upload API Error: ' . $e->getMessage());
    ApiResponse::error('Internal server error', 500);
}
