<?php
$dir = __DIR__;
if (!function_exists('imagecreatetruecolor')) {
    fwrite(STDERR, "GD not available\n");
    exit(1);
}
$sizes = [72, 96, 128, 144, 152, 192, 384, 512];
foreach ($sizes as $size) {
    $im = imagecreatetruecolor($size, $size);
    imagesavealpha($im, true);
    $transparent = imagecolorallocatealpha($im, 0, 0, 0, 127);
    imagefill($im, 0, 0, $transparent);
    $green = imagecolorallocate($im, 37, 211, 102);
    imagefilledellipse($im, (int)($size / 2), (int)($size / 2), $size - 2, $size - 2, $green);
    $white = imagecolorallocate($im, 255, 255, 255);
    $bw = (int)($size * 0.45);
    $bh = (int)($size * 0.32);
    $bx = (int)(($size - $bw) / 2);
    $by = (int)(($size - $bh) / 2 - $size * 0.02);
    imagefilledrectangle($im, $bx, $by, $bx + $bw, $by + $bh, $white);
    imagefilledellipse($im, $bx + (int)($bw * 0.25), $by + $bh, (int)($bw * 0.35), (int)($bh * 0.5), $white);
    $path = $dir . "/icon-{$size}x{$size}.png";
    imagepng($im, $path);
    imagedestroy($im);
    echo "Wrote $path\n";
}
copy("$dir/icon-192x192.png", "$dir/icon-192.png");
copy("$dir/icon-512x512.png", "$dir/icon-512.png");
echo "DONE\n";
