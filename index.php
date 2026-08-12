<?php
/**
 * Gilhan Messages — entry point.
 * Redirects to the main messaging application.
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
    <title>Gilhan — Error</title>
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Sora:wght@400;500&display=swap" rel="stylesheet">
    <style>
        body { font-family: Sora, sans-serif; text-align: center; padding: 50px; background: #080808; color: #f4f4f4; min-height: 100vh; }
        .error { background: #121212; padding: 36px; border: 1px solid rgba(255,255,255,0.14); max-width: 500px; margin: 0 auto; }
        h1 { font-family: "Cormorant Garamond", serif; font-weight: 500; font-size: 42px; margin-bottom: 12px; }
        p { color: #9a9a9a; line-height: 1.5; }
        code { color: #ece6dc; }
    </style>
</head>
<body>
    <div class="error">
        <h1>Gilhan</h1>
        <p>The messaging application file could not be found.</p>
        <p>Please ensure <code>enhanced-whatsapp-fixed.html</code> exists in this directory.</p>
    </div>
</body>
</html>';
