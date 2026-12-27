<?php
declare(strict_types=1);
function sara_head(string $title): void {
    if (function_exists('sara_session')) sara_session(); // session before any output (CSRF)
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
        . '<title>' . htmlspecialchars($title) . ' · Sara Learning App</title>'
        . '<meta name="theme-color" content="#6d28d9">'
        . '<link rel="manifest" href="manifest.json">'
        . '<link rel="icon" href="assets/icons/icon-192.png">'
        . '<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">'
        . '<meta name="apple-mobile-web-app-capable" content="yes">'
        . '<meta name="mobile-web-app-capable" content="yes">'
        . '<meta name="apple-mobile-web-app-status-bar-style" content="default">'
        . '<meta name="apple-mobile-web-app-title" content="Sara Learn">'
        . '<link rel="stylesheet" href="assets/app.css?v=2.0">'
        . '</head><body class="auth-body">';
}
function sara_foot(): void {
    echo '<script>if("serviceWorker" in navigator){addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));}'
        . 'document.addEventListener("contextmenu",e=>{if(!e.target.closest("input,textarea"))e.preventDefault();});'
        . 'document.addEventListener("selectstart",e=>{if(!e.target.closest("input,textarea"))e.preventDefault();});'
        . '</script></body></html>';
}
function sara_auth_card_open(string $heading, string $bn): void {
    echo '<main class="auth-card"><img class="auth-icon" src="assets/icons/icon-192.png" alt="" draggable="false">'
        . '<h1>Sara Learning App</h1><p class="auth-bn bn">সারা লার্নিং অ্যাপ</p>'
        . '<h2>' . htmlspecialchars($heading) . ' <span class="bn">' . htmlspecialchars($bn) . '</span></h2>';
}
