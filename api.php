<?php
declare(strict_types=1);
require_once __DIR__ . '/lib/auth.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
function out(array $data, int $code = 200): void { http_response_code($code); echo json_encode($data); exit; }
if (!sara_installed()) out(['error' => 'not_installed'], 503);
sara_migrate();
try { $user = sara_current_user(); }
catch (SaraUnavailable $e) { header('Retry-After: 2'); out(['error' => 'busy'], 503); }
if (!$user) out(['error' => 'login_required'], 401);
$uid = (int)$user['id'];
$action = (string)($_GET['action'] ?? '');
if ($action !== 'logout') sara_session_release();
$db = sara_db();
function practice_meta($book){ return in_array($book,['practice-blank','practice-fourline','practice-bengali'],true) ? ['id'=>$book,'pages'=>10] : null; }

/* Fresh catalog + this user's progress. Called on every app open, on return
   to the bookshelf, and on visibility resume. Never cached by SW/browser. */
if ($action === 'catalog' || $action === 'state') {
    $catalog = sara_books();
    $books = [];
    foreach ($catalog as $b) $books[$b['id']] = ['lastPage' => 1, 'stars' => [], 'drawn' => []];
    $st = $db->prepare('SELECT book, last_page FROM book_state WHERE user_id=?');
    $st->execute([$uid]);
    foreach ($st as $r) if (isset($books[$r['book']])) $books[$r['book']]['lastPage'] = (int)$r['last_page'];
    $st = $db->prepare("SELECT book, page, star, (LENGTH(strokes) > 2) AS has
                        FROM page_work WHERE user_id=?");
    $st->execute([$uid]);
    foreach ($st as $r) {
        if (!isset($books[$r['book']])) continue;
        if ((int)$r['star'] === 1) $books[$r['book']]['stars'][] = (int)$r['page'];
        if ((int)$r['has'] === 1) $books[$r['book']]['drawn'][] = (int)$r['page'];
    }
    $settings = ['pencilOnly' => '0']; // finger works by default; parents can turn on pencil-only
    $st = $db->prepare('SELECT k, v FROM user_settings WHERE user_id=?');
    $st->execute([$uid]);
    foreach ($st as $r) $settings[$r['k']] = $r['v'];
    if ($uid === 0) { // legacy session before first registration
        $st = $db->prepare("SELECT v FROM settings WHERE k='app_pencilOnly'");
        $st->execute(); $v = $st->fetch()['v'] ?? null;
        if ($v !== null) $settings['pencilOnly'] = $v;
    }
    $payload = [
        'catalog' => $catalog,
        'books' => $books,
        'settings' => $settings,
        'user' => ['id' => $uid, 'name' => $user['name'], 'email' => $user['email'],
                   'isAdmin' => !empty($user['is_admin'])],
        'serverTime' => time(),
    ];
    $etag = '"' . hash('sha256', json_encode([$catalog, $books, $settings, $uid])) . '"';
    header('ETag: ' . $etag);
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
    out($payload);
}
if ($action === 'page') {
    $book = (string)($_GET['book'] ?? ''); $page = (int)($_GET['page'] ?? 0);
    $meta = practice_meta($book) ?: sara_book($book);
    if (!$meta || $page < 1 || $page > (int)$meta['pages']) out(['error' => 'bad_page'], 400);
    $st = $db->prepare('SELECT strokes, star FROM page_work WHERE user_id=? AND book=? AND page=?');
    $st->execute([$uid, $book, $page]);
    $row = $st->fetch();
    out(['strokes' => $row && $row['strokes'] ? json_decode($row['strokes'], true) : [],
         'star' => $row ? (bool)(int)$row['star'] : false]);
}
/* Admin add-book: multipart upload, handled before JSON body parsing. */
if ($action === 'addbook') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'method'], 405);
    if (!sara_check_csrf()) out(['error' => 'csrf'], 403);
    if (empty($user['is_admin'])) out(['error' => 'admin_only'], 403);
    $title = trim((string)($_POST['title'] ?? ''));
    $bn = trim((string)($_POST['bn'] ?? ''));
    $color = preg_match('/^#[0-9a-fA-F]{6}$/', (string)($_POST['color'] ?? ''))
        ? $_POST['color'] : '#26a69a';
    if ($title === '' || mb_strlen($title) > 160) out(['error' => 'bad_title'], 400);
    $slug = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($title)), '-');
    if ($slug === '') $slug = 'book-' . date('Ymd-His');
    $slug = substr($slug, 0, 40);
    $base = $slug; $i = 2;
    while (is_dir(sara_root() . '/assets/pages/' . $slug)) $slug = $base . '-' . $i++;
    $files = $_FILES['pages'] ?? null;
    if (!$files || !is_array($files['tmp_name'] ?? null)) out(['error' => 'no_files'], 400);
    $names = $files['name']; $tmps = $files['tmp_name']; $errs = $files['error']; $sizes = $files['size'];
    $order = array_keys($tmps);
    usort($order, fn($a, $b) => strnatcasecmp((string)$names[$a], (string)$names[$b]));
    if (count($order) < 1 || count($order) > 200) out(['error' => 'bad_count'], 400);
    $pageDir = sara_root() . '/assets/pages/' . $slug;
    $thumbDir = sara_root() . '/assets/thumbs/' . $slug;
    if (!mkdir($pageDir, 0755, true) || !mkdir($thumbDir, 0755, true)) out(['error' => 'mkdir'], 500);
    $saved = 0;
    foreach ($order as $idx) {
        if (($errs[$idx] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) continue;
        if (($sizes[$idx] ?? 0) > 10 * 1024 * 1024) continue;
        $info = @getimagesize($tmps[$idx]);
        if (!$info) continue;
        $type = $info[2];
        $ext = [IMAGETYPE_WEBP => 'webp', IMAGETYPE_PNG => 'png', IMAGETYPE_JPEG => 'jpg'][$type] ?? null;
        if (!$ext) continue;
        $saved++;
        $dest = $pageDir . '/' . sprintf('%03d.%s', $saved, $ext);
        $thumb = $thumbDir . '/' . sprintf('%03d.%s', $saved, $ext);
        $made = false;
        if (function_exists('imagecreatefromstring')) {
            $im = @imagecreatefromstring((string)file_get_contents($tmps[$idx]));
            if ($im) {
                $w0 = imagesx($im); $h0 = imagesy($im);
                $scale = min(1, 1150 / max(1, $w0));
                $page = imagescale($im, max(1, (int)round($w0 * $scale)), max(1, (int)round($h0 * $scale)));
                $tscale = min(1, 240 / max(1, $w0));
                $th = imagescale($im, max(1, (int)round($w0 * $tscale)), max(1, (int)round($h0 * $tscale)));
                if ($page && function_exists('imagewebp')) {
                    $made = imagewebp($page, $pageDir . '/' . sprintf('%03d.webp', $saved), 76);
                    if ($made && $th) imagewebp($th, $thumbDir . '/' . sprintf('%03d.webp', $saved), 72);
                }
                if ($page) imagedestroy($page);
                if ($th) imagedestroy($th);
                imagedestroy($im);
            }
        }
        if (!$made) { // store original as-is; img.php serves png/jpg too
            if (!move_uploaded_file($tmps[$idx], $dest)) { $saved--; continue; }
            @copy($dest, $thumb);
        }
        @chmod($pageDir . '/' . sprintf('%03d.webp', $saved), 0644);
        @chmod($dest, 0644);
    }
    if ($saved < 1) {
        foreach (glob($pageDir . '/*') ?: [] as $f) @unlink($f);
        foreach (glob($thumbDir . '/*') ?: [] as $f) @unlink($f);
        @rmdir($pageDir); @rmdir($thumbDir);
        out(['error' => 'no_valid_images'], 400);
    }
    file_put_contents($pageDir . '/book.json',
        json_encode(['title' => $title, 'bn' => $bn, 'color' => $color], JSON_UNESCAPED_UNICODE));
    $sort = (int)$db->query('SELECT COALESCE(MAX(sort_order),0)+10 s FROM books')->fetch()['s'];
    $db->prepare('INSERT INTO books (id,title,bn,color,pages,sort_order,active) VALUES (?,?,?,?,?,?,1)
                  ON DUPLICATE KEY UPDATE title=VALUES(title), bn=VALUES(bn), color=VALUES(color),
                  pages=VALUES(pages), active=1')
       ->execute([$slug, $title, $bn, $color, $saved, $sort]);
    out(['ok' => true, 'book' => ['id' => $slug, 'title' => $title, 'bn' => $bn,
                                  'color' => $color, 'pages' => $saved]]);
}
// Everything below changes data: POST + CSRF + JSON.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'method'], 405);
if (!sara_check_csrf()) out(['error' => 'csrf'], 403);
$raw = file_get_contents('php://input');
if (strlen((string)$raw) > 2_000_000) out(['error' => 'too_large'], 413);
$in = json_decode((string)$raw, true);
if (!is_array($in)) $in = [];

if ($action === 'save') {
    $book = (string)($in['book'] ?? ''); $page = (int)($in['page'] ?? 0);
    $meta = practice_meta($book) ?: sara_book($book);
    if (!$meta || $page < 1 || $page > (int)$meta['pages']) out(['error' => 'bad_page'], 400);
    $strokes = $in['strokes'] ?? [];
    if (!is_array($strokes) || count($strokes) > 3000) out(['error' => 'bad_strokes'], 400);
    $clean = [];
    foreach ($strokes as $s) {
        if (!is_array($s) || !isset($s['points']) || !is_array($s['points'])) continue;
        $tool = in_array($s['tool'] ?? '', ['pen', 'marker', 'eraser'], true) ? $s['tool'] : 'pen';
        $color = preg_match('/^#[0-9a-fA-F]{6}$/', (string)($s['color'] ?? '')) ? $s['color'] : '#222222';
        $width = max(0.001, min(0.08, (float)($s['width'] ?? 0.008)));
        $pts = [];
        foreach (array_slice($s['points'], 0, 4000) as $p) {
            if (!is_array($p) || count($p) < 2) continue;
            $pts[] = [round(max(-0.1, min(1.1, (float)$p[0])), 4),
                      round(max(-0.1, min(1.1, (float)$p[1])), 4),
                      round(max(0.0, min(1.0, (float)($p[2] ?? 0.5))), 3)];
        }
        if ($pts) $clean[] = ['tool' => $tool, 'color' => $color, 'width' => $width, 'points' => $pts];
    }
    $json = json_encode($clean);
    if (strlen($json) > 1_500_000) out(['error' => 'too_large'], 413);
    $db->prepare('INSERT INTO page_work (user_id, book, page, strokes) VALUES (?,?,?,?)
                  ON DUPLICATE KEY UPDATE strokes = VALUES(strokes)')
       ->execute([$uid, $book, $page, $json]);
    out(['ok' => true, 'strokes' => count($clean)]);
}
if ($action === 'star') {
    $book = (string)($in['book'] ?? ''); $page = (int)($in['page'] ?? 0);
    $star = !empty($in['star']) ? 1 : 0;
    $meta = practice_meta($book) ?: sara_book($book);
    if (!$meta || $page < 1 || $page > (int)$meta['pages']) out(['error' => 'bad_page'], 400);
    $db->prepare('INSERT INTO page_work (user_id, book, page, star) VALUES (?,?,?,?)
                  ON DUPLICATE KEY UPDATE star = VALUES(star)')
       ->execute([$uid, $book, $page, $star]);
    out(['ok' => true, 'star' => (bool)$star]);
}
if ($action === 'lastpage') {
    $book = (string)($in['book'] ?? ''); $page = (int)($in['page'] ?? 1);
    $meta = practice_meta($book) ?: sara_book($book);
    if (!$meta) out(['error' => 'bad_book'], 400);
    $page = max(1, min((int)$meta['pages'], $page));
    $db->prepare('INSERT INTO book_state (user_id, book, last_page) VALUES (?,?,?)
                  ON DUPLICATE KEY UPDATE last_page = VALUES(last_page)')
       ->execute([$uid, $book, $page]);
    out(['ok' => true]);
}
if ($action === 'settings') {
    if (array_key_exists('pencilOnly', $in)) {
        if ($uid > 0) {
            $db->prepare('INSERT INTO user_settings (user_id,k,v) VALUES (?,?,?)
                          ON DUPLICATE KEY UPDATE v=VALUES(v)')
               ->execute([$uid, 'pencilOnly', $in['pencilOnly'] ? '1' : '0']);
        } else {
            $db->prepare("INSERT INTO settings (k,v) VALUES ('app_pencilOnly',?)
                          ON DUPLICATE KEY UPDATE v=VALUES(v)")
               ->execute([$in['pencilOnly'] ? '1' : '0']);
        }
    }
    out(['ok' => true]);
}
if ($action === 'clearpage') {
    $book = (string)($in['book'] ?? ''); $page = (int)($in['page'] ?? 0);
    if (!practice_meta($book) && !sara_book($book)) out(['error' => 'bad_book'], 400);
    $db->prepare("UPDATE page_work SET strokes='[]' WHERE user_id=? AND book=? AND page=?")
       ->execute([$uid, $book, $page]);
    out(['ok' => true]);
}
if ($action === 'clearbook') {
    $book = (string)($in['book'] ?? '');
    if (!practice_meta($book) && !sara_book($book)) out(['error' => 'bad_book'], 400);
    $db->prepare("UPDATE page_work SET strokes='[]', star=0 WHERE user_id=? AND book=?")
       ->execute([$uid, $book]);
    out(['ok' => true]);
}
if ($action === 'changepassword') {
    if ($uid < 1) out(['error' => 'legacy'], 400);
    $cur = (string)($in['current'] ?? ''); $new = (string)($in['new'] ?? '');
    $st = $db->prepare('SELECT password_hash FROM users WHERE id=?');
    $st->execute([$uid]);
    $hash = (string)($st->fetch()['password_hash'] ?? '');
    if (!password_verify($cur, $hash)) out(['error' => 'wrong_current'], 400);
    if (strlen($new) < 6) out(['error' => 'too_short'], 400);
    $db->prepare('UPDATE users SET password_hash=? WHERE id=?')
       ->execute([password_hash($new, PASSWORD_DEFAULT), $uid]);
    out(['ok' => true]);
}
if ($action === 'removebook') { // admin: hide a book (files + progress kept)
    if (empty($user['is_admin'])) out(['error' => 'admin_only'], 403);
    $book = (string)($in['book'] ?? '');
    if (!preg_match('/^[a-z0-9][a-z0-9_-]{0,47}$/', $book)) out(['error' => 'bad_book'], 400);
    // Folder-discovered books: insert an inactive row so the scan hides it.
    $db->prepare('INSERT INTO books (id,title,active) VALUES (?,?,0)
                  ON DUPLICATE KEY UPDATE active=0')->execute([$book, $book]);
    out(['ok' => true]);
}
if ($action === 'restorebook') {
    if (empty($user['is_admin'])) out(['error' => 'admin_only'], 403);
    $book = (string)($in['book'] ?? '');
    $db->prepare('UPDATE books SET active=1 WHERE id=?')->execute([$book]);
    out(['ok' => true]);
}
if ($action === 'logout') { sara_logout(); out(['ok' => true]); }
out(['error' => 'unknown_action'], 400);
