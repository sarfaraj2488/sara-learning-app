<?php
// One time only: the label column left the alphabet letter pages, so the practice boxes moved to the left and grew wider.
// Writing that was already saved in a box moves with its box. The rows as they were stay in page_work_before_wide.
// Run: php tools/shift_alphabet_ink.php <app folder> [marker file]
$app = rtrim($argv[1] ?? '', '/'); $mark = $argv[2] ?? getenv('HOME') . '/.sara-ink-wide';
if (!is_file("$app/config.php") || !is_file("$app/lib/db.php")) { echo "ink: no app\n"; return; }
if (is_file($mark)) { echo "ink: already moved\n"; return; }
require_once "$app/lib/db.php";
$live = $argv[3] ?? getenv('HOME') . '/.sara-live-version'; $t = is_file($live) ? (int)filemtime($live) : time(); // the wide pages went live then: newer writing is already in place
try {
    $db = sara_db();
    $db->exec('CREATE TABLE IF NOT EXISTS page_work_before_wide LIKE page_work'); // outside the transaction: MySQL commits on CREATE
    $db->beginTransaction();
    $where = "book='alphabet' AND page BETWEEN 4 AND 82 AND page NOT IN (16,56) AND strokes IS NOT NULL AND strokes<>'[]' AND UNIX_TIMESTAMP(updated_at) < $t";
    $rows = $db->query("SELECT user_id, page, strokes, updated_at FROM page_work WHERE $where FOR UPDATE")->fetchAll();
    $db->exec("INSERT IGNORE INTO page_work_before_wide SELECT * FROM page_work WHERE $where");
    $up = $db->prepare("UPDATE page_work SET strokes=?, updated_at=? WHERE user_id=? AND book='alphabet' AND page=?"); $n = 0;
    foreach ($rows as $r) {
        $S = json_decode($r['strokes'], true); if (!is_array($S)) continue;
        foreach ($S as &$s) {
            $P = $s['points'] ?? []; if (!$P) continue;
            $x = array_sum(array_column($P, 0)) / count($P) * 1150; $y = array_sum(array_column($P, 1)) / count($P) * 1628;
            if ($y < 384 || $y > 1514 || $x < 228) continue;                         // header, footer or the old label column
            $c = max(0, min(2, (int)round(($x - 372.7) / 289.3)));                      // which box of the row
            $d = ((227.7 + 347.3 * $c) - (372.7 + 289.3 * $c)) / 1150;                  // new middle minus old middle
            foreach ($s['points'] as &$p) $p[0] = round($p[0] + $d, 4);
            unset($p);
        }
        unset($s);
        $up->execute([json_encode($S), $r['updated_at'], $r['user_id'], $r['page']]); $n++;
    }
    $db->commit(); file_put_contents($mark, date('c')); echo "ink: moved writing on $n pages\n";
} catch (Throwable $e) { if (isset($db) && $db->inTransaction()) $db->rollBack(); echo 'ink: failed, nothing changed (' . get_class($e) . ")\n"; }
