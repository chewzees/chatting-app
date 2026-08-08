<?php
/**
 * WhatsApp Web Clone — entry point.
 * Redirects to the enhanced WhatsApp application.
 * API base is relative (api/); frontend auto-detects deployment path.
 */

if (file_exists(__DIR__ . '/enhanced-whatsapp-fixed.html')) {
    header('Location: enhanced-whatsapp-fixed.html');
    exit();
}

http_response_code(503);
echo '<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>WhatsApp Web Clone - Error</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f0f0f0; }
        .error { background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); max-width: 500px; margin: 0 auto; }
    </style>
</head>
<body>
    <div class="error">
        <h1>File Not Found</h1>
        <p>The WhatsApp application file could not be found.</p>
        <p>Please ensure <code>enhanced-whatsapp-fixed.html</code> exists in this directory.</p>
    </div>
</body>
</html>';
