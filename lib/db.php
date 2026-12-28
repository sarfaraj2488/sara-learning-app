<?php
declare(strict_types=1);
if (!function_exists('mb_strlen')) {
    function mb_strlen(string $s): int { return (int)preg_match_all('/./us', $s); }
}

function sara_config(): array {
    static $cfg = null;
    if ($cfg === null) {
        $cfg = require dirname(__DIR__) . '/config.php';
        // Optional v2 settings with safe defaults (live config.php is preserved on upgrade).
        $cfg += [
            'mail_from' => 'no-reply@gourfresh.net',
            'mail_from_name' => 'Sara Learning App',
            'app_url' => '',              // e.g. https://sara.gourfresh.net (auto-detected if empty)
            'require_invite_code' => false,
            'invite_code' => '',
            'mail_log_file' => '',        // local testing only: capture mail to a file instead of sending
        ];
    }
    return $cfg;
}
function sara_installed(): bool {
    $c = sara_config();
    return !empty($c['db_name']) && strpos((string)$c['db_name'], '__DB_') !== 0;
}
function sara_db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $c = sara_config();
        $host = (string)$c['db_host']; $port = '';
        if (preg_match('/^(.+):(\d+)$/', $host, $m)) { $host = $m[1]; $port = ';port=' . $m[2]; }
        $dsn = 'mysql:host=' . $host . $port . ';dbname=' . $c['db_name'] . ';charset=utf8mb4';
        // Shared hosting can briefly refuse connections; retry before giving up.
        for ($try = 1; ; $try++) {
            try {
                $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]);
                break;
            } catch (PDOException $e) {
                if ($try >= 4) throw $e;
                usleep(120000 * $try);
            }
        }
    }
    return $pdo;
}
function sara_root(): string { return dirname(__DIR__); }

/** Count real page image files for a book folder (001.webp / .png / .jpg). */
function sara_count_pages(string $id): int {
    $dir = sara_root() . '/assets/pages/' . $id;
    if (!is_dir($dir)) return 0;
    $n = 0;
    foreach (scandir($dir) ?: [] as $f) {
        if (preg_match('/^\d{3}\.(webp|png|jpe?g)$/i', $f)) $n++;
    }
    return $n;
}
/**
 * Fresh book catalog: DB rows merged with a filesystem scan, so a new book
 * folder dropped on the server appears on next app open with no code change.
 * A folder may carry book.json: {"title":"...","bn":"...","color":"#...","sort":50}
 */
function sara_books(): array {
    $byId = [];
    try {
        foreach (sara_db()->query('SELECT id,title,bn,color,pages,sort_order,active FROM books') as $r) {
            if ((int)$r['active'] !== 1) { $byId[$r['id']] = ['id'=>$r['id'],'title'=>$r['title'],'bn'=>'','color'=>'#000000','pages'=>0,'sort'=>9999,'inactive'=>true]; continue; }
            $byId[$r['id']] = [
                'id' => $r['id'], 'title' => $r['title'], 'bn' => $r['bn'],
                'color' => $r['color'] ?: '#7c4dff', 'pages' => (int)$r['pages'],
                'sort' => (int)$r['sort_order'],
            ];
        }
    } catch (Throwable $e) { /* pre-migration: fall through to scan/json */ }
    $pagesDir = sara_root() . '/assets/pages';
    if (is_dir($pagesDir)) {
        foreach (scandir($pagesDir) ?: [] as $id) {
            if (!preg_match('/^[a-z0-9][a-z0-9_-]{0,47}$/', $id)) continue;
            if (!is_dir($pagesDir . '/' . $id)) continue;
            $count = sara_count_pages($id);
            if ($count < 1) continue;
            if (!empty($byId[$id]['inactive'])) continue;
            if (!isset($byId[$id])) {
                $meta = [];
                $jf = $pagesDir . '/' . $id . '/book.json';
                if (is_file($jf)) $meta = json_decode((string)file_get_contents($jf), true) ?: [];
                $byId[$id] = [
                    'id' => $id,
                    'title' => (string)($meta['title'] ?? ucwords(str_replace(['-','_'], ' ', $id))),
                    'bn' => (string)($meta['bn'] ?? ''),
                    'color' => preg_match('/^#[0-9a-fA-F]{6}$/', (string)($meta['color'] ?? '')) ? $meta['color'] : '#26a69a',
                    'pages' => $count,
                    'sort' => (int)($meta['sort'] ?? 500),
                ];
            } else {
                $byId[$id]['pages'] = $count; // filesystem is truth for page count
            }
        }
    }
    if (!$byId) { // last-resort fallback to bundled json
        $json = json_decode((string)@file_get_contents(sara_root() . '/assets/books.json'), true) ?: [];
        foreach ($json as $i => $b) $byId[$b['id']] = $b + ['sort' => ($i + 1) * 10];
    }
    $books = array_values(array_filter($byId, fn($b) => (int)$b['pages'] > 0));
    usort($books, fn($a, $b) => [$a['sort'], $a['title']] <=> [$b['sort'], $b['title']]);
    foreach ($books as &$b) {
        unset($b['sort']);
        // Changes only when page files change, so tablets re-download a book only then.
        $b['v'] = max((int)@filemtime(sara_root() . '/assets/pages/' . $b['id'] . '/001.webp'), (int)@filemtime(sara_root() . '/assets/pages/' . $b['id']));
    }
    return $books;
}
function sara_book(string $id): ?array {
    if (!preg_match('/^[a-z0-9][a-z0-9_-]{0,47}$/', $id)) return null;
    $pages = sara_count_pages($id); // only this book's folder, not the whole library
    if ($pages < 1) return null;
    try {
        $st = sara_db()->prepare('SELECT title, active FROM books WHERE id=?');
        $st->execute([$id]); $r = $st->fetch();
        if ($r && (int)$r['active'] !== 1) return null;
    } catch (Throwable $e) { $r = null; }
    return ['id' => $id, 'title' => $r['title'] ?? $id, 'pages' => $pages];
}
