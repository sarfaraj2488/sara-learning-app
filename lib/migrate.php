<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';

/**
 * Idempotent v1 -> v2 migration. Runs automatically on first request after
 * the update files are uploaded. Preserves every drawing/star: legacy rows
 * get user_id=0 and are claimed by the first registered user.
 */
function sara_migrate(): void {
    static $done = false;
    if ($done || !sara_installed()) return;
    $done = true;
    try {
        $db = sara_db();
        $ver = null;
        try {
            $st = $db->prepare("SELECT v FROM settings WHERE k='schema_version'");
            $st->execute(); $ver = $st->fetch()['v'] ?? null;
        } catch (Throwable $e) { /* settings table may not exist yet */ }
        if ($ver === '3') return;
        if ($ver === '2') { // v3: no child's name in a public book title
            $db->prepare("UPDATE books SET title='Picture Cards', bn='ছবির কার্ড' WHERE id='shan'")->execute();
            $db->prepare("UPDATE settings SET v='3' WHERE k='schema_version'")->execute();
            return;
        }
        $db->query("SELECT GET_LOCK('sara_migrate_v2', 10)");
        try {
            // Re-check inside the lock.
            try {
                $st = $db->prepare("SELECT v FROM settings WHERE k='schema_version'");
                $st->execute(); if (($st->fetch()['v'] ?? null) === '2') return;
            } catch (Throwable $e) {}
            $sql = (string)file_get_contents(sara_root() . '/schema.sql');
            foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
                if (stripos($stmt, 'CREATE TABLE') !== false) $db->exec($stmt);
            }
            $cols = function (string $table) use ($db): array {
                $out = [];
                foreach ($db->query("SHOW COLUMNS FROM `$table`") as $r) $out[] = $r['Field'];
                return $out;
            };
            // page_work / book_state: add user_id (0 = legacy) and widen keys.
            if (!in_array('user_id', $cols('page_work'), true)) {
                $db->exec('ALTER TABLE page_work ADD COLUMN user_id INT UNSIGNED NOT NULL DEFAULT 0 FIRST');
                $db->exec('ALTER TABLE page_work DROP PRIMARY KEY, ADD PRIMARY KEY (user_id, book, page)');
                $db->exec('ALTER TABLE page_work MODIFY book VARCHAR(48) NOT NULL');
            }
            if (!in_array('user_id', $cols('book_state'), true)) {
                $db->exec('ALTER TABLE book_state ADD COLUMN user_id INT UNSIGNED NOT NULL DEFAULT 0 FIRST');
                $db->exec('ALTER TABLE book_state DROP PRIMARY KEY, ADD PRIMARY KEY (user_id, book)');
                $db->exec('ALTER TABLE book_state MODIFY book VARCHAR(48) NOT NULL');
            }
            if (!in_array('user_id', $cols('remember_tokens'), true)) {
                $db->exec('ALTER TABLE remember_tokens ADD COLUMN user_id INT UNSIGNED NOT NULL DEFAULT 0');
            }
            // Legacy remember cookies belong to no user: clear them (one fresh login).
            $db->exec('DELETE FROM remember_tokens WHERE user_id = 0');
            // Seed catalog from bundled books.json (only if empty).
            $n = (int)$db->query('SELECT COUNT(*) c FROM books')->fetch()['c'];
            if ($n === 0) {
                $json = json_decode((string)@file_get_contents(sara_root() . '/assets/books.json'), true) ?: [];
                $ins = $db->prepare('INSERT IGNORE INTO books (id,title,bn,color,pages,sort_order) VALUES (?,?,?,?,?,?)');
                foreach ($json as $i => $b) {
                    $ins->execute([$b['id'], $b['title'], $b['bn'] ?? '', $b['color'] ?? '#7c4dff',
                                   (int)($b['pages'] ?? 0), ($i + 1) * 10]);
                }
            }
            $db->prepare("INSERT INTO settings (k,v) VALUES ('schema_version','2')
                          ON DUPLICATE KEY UPDATE v='2'")->execute();
        } finally {
            $db->query("SELECT RELEASE_LOCK('sara_migrate_v2')");
        }
    } catch (Throwable $e) {
        error_log('Sara migrate failed: ' . $e->getMessage());
    }
}
