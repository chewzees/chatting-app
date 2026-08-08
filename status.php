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
        <title>WhatsApp Web Clone - Status</title>
        <style>
            body { 
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; 
                margin: 0; 
                padding: 20px; 
                background: #f5f5f5; 
                color: #333; 
            }
            .container { 
                max-width: 800px; 
                margin: 0 auto; 
                background: white; 
                border-radius: 8px; 
                box-shadow: 0 2px 10px rgba(0,0,0,0.1); 
                overflow: hidden;
            }
            .header { 
                background: #25d366; 
                color: white; 
                padding: 20px; 
                text-align: center; 
            }
            .section { 
                padding: 20px; 
                border-bottom: 1px solid #eee; 
            }
            .section:last-child { 
                border-bottom: none; 
            }
            .section h3 { 
                margin: 0 0 15px 0; 
                color: #25d366; 
            }
            .status-grid { 
                display: grid; 
                grid-template-columns: 1fr 1fr; 
                gap: 10px; 
            }
            .status-item { 
                display: flex; 
                justify-content: space-between; 
                padding: 8px 12px; 
                background: #f8f9fa; 
                border-radius: 4px; 
            }
            .status-ok { 
                color: #28a745; 
                font-weight: bold; 
            }
            .status-error { 
                color: #dc3545; 
                font-weight: bold; 
            }
            .links { 
                text-align: center; 
                padding: 20px; 
            }
            .links a { 
                display: inline-block; 
                margin: 5px 10px; 
                padding: 10px 20px; 
                background: #25d366; 
                color: white; 
                text-decoration: none; 
                border-radius: 5px; 
                transition: background 0.2s; 
            }
            .links a:hover { 
                background: #20b954; 
            }
            @media (max-width: 600px) {
                .status-grid { 
                    grid-template-columns: 1fr; 
                }
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>📱 WhatsApp Web Clone</h1>
                <p>Server Status Dashboard</p>
                <p><small>Last checked: ' . $status['timestamp'] . '</small></p>
            </div>
            
            <div class="section">
                <h3>🖥️ Server Information</h3>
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
                <h3>📁 File Status</h3>
                <div class="status-grid">';
    
    foreach ($status['files'] as $key => $value) {
        $statusClass = $value ? 'status-ok' : 'status-error';
        $statusText = $value ? '✅ Found' : '❌ Missing';
        echo '<div class="status-item">
                <span>' . ucwords(str_replace('_', ' ', $key)) . ':</span>
                <span class="' . $statusClass . '">' . $statusText . '</span>
              </div>';
    }
    
    echo '</div>
            </div>
            
            <div class="section">
                <h3>🔌 API Files</h3>
                <div class="status-grid">';
    
    foreach ($status['api_files'] as $key => $value) {
        $statusClass = $value ? 'status-ok' : 'status-error';
        $statusText = $value ? '✅ Available' : '❌ Missing';
        echo '<div class="status-item">
                <span>' . ucwords(str_replace('_', ' ', $key)) . ':</span>
                <span class="' . $statusClass . '">' . $statusText . '</span>
              </div>';
    }
    
    echo '</div>
            </div>
            
            <div class="links">
                <h3>🚀 Quick Access</h3>
                <a href="enhanced-whatsapp-fixed.html">🚀 Launch WhatsApp</a>
                <a href="status.php">🔄 Refresh Status</a>
                <a href="status.php?format=json">📊 JSON Data</a>
            </div>
        </div>
    </body>
    </html>';
} else {
    // JSON output for API requests
    echo json_encode($status, JSON_PRETTY_PRINT);
}
?>
