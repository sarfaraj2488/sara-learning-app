<?php
declare(strict_types=1);
require_once __DIR__ . '/lib/auth.php';
// Page images are family material: login required, never public.
if (!sara_installed()) { http_response_code(403); exit; }
try {
    $allowed = sara_session_has_user() || sara_logged_in();
} catch (SaraUnavailable $e) { http_response_code(503); header('Retry-After: 2'); exit; }
session_write_close(); // let the other thumbnails load in parallel
if (!$allowed) { http_response_code(403); exit; }
$book = (string)($_GET['b'] ?? '');
$page = (int)($_GET['p'] ?? 0);
$thumb = (($_GET['t'] ?? '') === '1');
if (!preg_match('/^[a-z0-9][a-z0-9_-]{0,47}$/', $book) || $page < 1 || $page > 999) { http_response_code(404); exit; }
$find = function (string $dir) use ($page): ?string {
    foreach (['webp', 'png', 'jpg', 'jpeg'] as $ext) {
        $f = $dir . '/' . sprintf('%03d.%s', $page, $ext);
        if (is_file($f)) return $f;
    }
    return null;
};
$file = $thumb ? ($find(__DIR__ . '/assets/thumbs/' . $book)
                  ?? $find(__DIR__ . '/assets/pages/' . $book))
               : $find(__DIR__ . '/assets/pages/' . $book);
if (!$file) { http_response_code(404); exit; }
$types = ['webp' => 'image/webp', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg'];
header('Content-Type: ' . ($types[strtolower(pathinfo($file, PATHINFO_EXTENSION))] ?? 'application/octet-stream'));
header('Content-Length: ' . filesize($file));
header('Cache-Control: private, max-age=31536000, immutable');
header('X-Content-Type-Options: nosniff');
readfile($file);
