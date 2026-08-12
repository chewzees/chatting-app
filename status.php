<?php
// WhatsApp Web Clone - Status Check
header('Content-Type: application/json');

$status = [
    'timestamp' => date('Y-m-d H:i:s'),
    'server' => [
        'php_version' => phpversion(),
        'server_software' => $_SERVER['SERVER_SOFTWARE'] ?? 'Unknown',
        'document_root' => $_SERVER['DOCUMENT_ROOT'] ?? 'Unknown',
        'server_name' => $_SERVER['SERVER_NAME'] ?? 'Unknown',
        'server_port' => $_SERVER['SERVER_PORT'] ?? 'Unknown'
    ],
    'files' => [
        'enhanced_whatsapp' => file_exists('enhanced-whatsapp-fixed.html'),
        'index_php' => file_exists('index.php'),
        'htaccess' => file_exists('.htaccess'),
        'api_folder' => is_dir('api'),
        'database_folder' => is_dir('database')
    ],
    'api_files' => [
        'chats_php' => file_exists('api/chats.php'),
        'messages_php' => file_exists('api/messages.php'),
        'users_php' => file_exists('api/users.php')
    ],
    'permissions' => [
        'current_dir_readable' => is_readable('.'),
        'current_dir_writable' => is_writable('.'),
        'api_dir_readable' => is_readable('api'),
        'database_dir_readable' => is_readable('database')
    ],
    'urls' => [
        'base_url' => 'http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['REQUEST_URI']),
        'app_url' => 'http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['REQUEST_URI']) . '/enhanced-whatsapp-fixed.html',
        'api_base' => 'http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['REQUEST_URI']) . '/api'
    ]
];

// Check if this is a browser request or API request
if (isset($_GET['format']) && $_GET['format'] === 'html') {
    // HTML output for browser viewing
    echo '<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Gilhan — Status</title>
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Sora:wght@300;400;500&display=swap" rel="stylesheet">
        <style>
            body {
                font-family: "Sora", sans-serif;
                margin: 0;
                padding: 24px;
                background: radial-gradient(circle at 50% -10%, rgba(255,255,255,0.06), transparent 40%), #080808;
                color: #f4f4f4;
                min-height: 100vh;
            }
            .container {
                max-width: 800px;
                margin: 0 auto;
                background: #121212;
                border: 1px solid rgba(255,255,255,0.12);
                overflow: hidden;
            }
            .header {
                background: transparent;
                color: #f4f4f4;
                padding: 36px 24px;
                text-align: center;
                border-bottom: 1px solid rgba(255,255,255,0.12);
            }
            .header h1 {
                font-family: "Cormorant Garamond", serif;
                font-weight: 500;
                font-size: 48px;
                margin: 0 0 8px;
                letter-spacing: 0.02em;
            }
            .header p { color: #9a9a9a; margin: 4px 0; }
            .section {
                padding: 20px;
                border-bottom: 1px solid rgba(255,255,255,0.08);
            }
            .section:last-child { border-bottom: none; }
            .section h3 {
                margin: 0 0 15px 0;
                color: #ece6dc;
                font-size: 12px;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                font-weight: 500;
            }
            .status-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
            }
            .status-item {
                display: flex;
                justify-content: space-between;
                padding: 10px 12px;
                background: #1a1a1a;
                border: 1px solid rgba(255,255,255,0.08);
            }
            .status-ok { color: #9fbf8f; font-weight: 600; }
            .status-error { color: #c45c5c; font-weight: 600; }
            .links { text-align: center; padding: 24px; }
            .links a {
                display: inline-block;
                margin: 5px 10px;
                padding: 12px 22px;
                background: transparent;
                color: #f4f4f4;
                text-decoration: none;
                border: 1px solid rgba(255,255,255,0.28);
                letter-spacing: 0.12em;
                text-transform: uppercase;
                font-size: 11px;
                transition: background 0.2s, color 0.2s;
            }
            .links a:hover { background: #f4f4f4; color: #0a0a0a; }
            @media (max-width: 600px) {
                .status-grid { grid-template-columns: 1fr; }
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>Gilhan</h1>
                <p>Server Status Dashboard</p>
                <p><small>Last checked: ' . $status['timestamp'] . '</small></p>
            </div>
            
            <div class="section">
                <h3>Server Information</h3>
                <div class="status-grid">';
    
    foreach ($status['server'] as $key => $value) {
        echo '<div class="status-item">
                <span>' . ucwords(str_replace('_', ' ', $key)) . ':</span>
                <span>' . htmlspecialchars($value) . '</span>
              </div>';
    }
    
    echo '</div>
            </div>
            
            <div class="section">
                <h3>File Status</h3>
                <div class="status-grid">';
    
    foreach ($status['files'] as $key => $value) {
        $statusClass = $value ? 'status-ok' : 'status-error';
        $statusText = $value ? 'Found' : 'Missing';
        echo '<div class="status-item">
                <span>' . ucwords(str_replace('_', ' ', $key)) . ':</span>
                <span class="' . $statusClass . '">' . $statusText . '</span>
              </div>';
    }
    
    echo '</div>
            </div>
            
            <div class="section">
                <h3>API Files</h3>
                <div class="status-grid">';
    
    foreach ($status['api_files'] as $key => $value) {
        $statusClass = $value ? 'status-ok' : 'status-error';
        $statusText = $value ? 'Available' : 'Missing';
        echo '<div class="status-item">
                <span>' . ucwords(str_replace('_', ' ', $key)) . ':</span>
                <span class="' . $statusClass . '">' . $statusText . '</span>
              </div>';
    }
    
    echo '</div>
            </div>
            
            <div class="links">
                <h3>Quick Access</h3>
                <a href="enhanced-whatsapp-fixed.html">Open Gilhan</a>
                <a href="status.php?format=html">Refresh Status</a>
                <a href="status.php">JSON Data</a>
            </div>
        </div>
    </body>
    </html>';
} else {
    // JSON output for API requests
    echo json_encode($status, JSON_PRETTY_PRINT);
}
?>
