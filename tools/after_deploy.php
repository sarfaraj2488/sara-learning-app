<?php
// Runs on the server after each update: draws the corrections in patches/ over the original page images.
// Originals are kept once in ~/sara-pages-original, so the same patch can be applied again at any time.
$app = rtrim($argv[1] ?? '', '/');
// Files that the app no longer uses. The copy step only adds files, so they are taken away here, by exact name.
const RETIRED = ['assets/songs/az.mp4', 'assets/songs/bn.mp4', 'assets/songs/az.webp', 'assets/songs/bn.webp', 'assets/songs.js', 'assets/songs.css', 'assets/photos/cover-song-az.webp', 'assets/photos/cover-song-bn.webp'];
if ($app) foreach ([$app, dirname($app) . '/sara-test'] as $dir) { foreach (RETIRED as $f) if (is_file("$dir/$f")) unlink("$dir/$f"); if (is_dir("$dir/assets/songs")) @rmdir("$dir/assets/songs"); }
 if ($app) (function ($argv) { include __DIR__ . '/shift_alphabet_ink.php'; })(['', $app]);
 $src = dirname(__DIR__) . '/patches'; $keep = getenv('SARA_ORIGINALS') ?: getenv('HOME') . '/sara-pages-original';
$man = json_decode((string)@file_get_contents("$src/patches.json"), true);
if (!$app || !is_dir("$app/assets/pages") || !$man) exit("no patches\n");
$ctx = hash_init('sha256'); foreach (glob("$src/*") as $f) hash_update_file($ctx, $f); $sig = hash_final($ctx);
if (@file_get_contents("$keep/.applied") === $sig) exit("pages already corrected\n");
$n = 0; $bad = 0;
foreach ($man as $page => $boxes) {
    [$book, $num] = explode('/', $page);
    $orig = "$keep/$book/$num.webp"; $live = "$app/assets/pages/$book/$num.webp";
    if (!is_file($orig)) { @mkdir(dirname($orig), 0755, true); if (!is_file($live) || !copy($live, $orig)) { $bad++; continue; } }
    $im = @imagecreatefromwebp($orig); if (!$im) { $bad++; continue; }
    foreach ($boxes as [$file, $x, $y]) { $p = @imagecreatefromwebp("$src/$file"); if (!$p) { $bad++; continue 2; } imagecopy($im, $p, $x, $y, 0, 0, imagesx($p), imagesy($p)); }
    if (!imagewebp($im, "$live.tmp", 86)) { $bad++; continue; }
    rename("$live.tmp", $live);
    $t = imagecreatetruecolor(240, 340); imagecopyresampled($t, $im, 0, 0, 0, 0, 240, 340, imagesx($im), imagesy($im));
    imagewebp($t, "$app/assets/thumbs/$book/$num.webp", 80); $n++;
}
if (!$bad) file_put_contents("$keep/.applied", $sig);
echo "corrected $n pages, $bad problems\n";
