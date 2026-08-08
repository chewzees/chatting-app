<?php
require_once '../database/config.php';

setupCORS();

try {
    $db = Database::getInstance();
    $db->fetchOne('SELECT 1 AS ok');
    ApiResponse::success([
        'ok' => true,
        'api_base' => getApiBaseUrl(),
        'app_base' => getAppBasePath(),
    ], 'OK');
} catch (Exception $e) {
    ApiResponse::error('Database unavailable', 503);
}
