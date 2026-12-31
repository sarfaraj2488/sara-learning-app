<?php
declare(strict_types=1);
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/layout.php';
if (!sara_installed()) { header('Location: install.php'); exit; }
sara_migrate();
try { $user = sara_current_user(); }
catch (SaraUnavailable $e) {
    http_response_code(503); header('Retry-After: 3'); header('Refresh: 3');
    sara_head('Please wait'); sara_auth_card_open('One moment', '/ একটু অপেক্ষা করো');
    echo '<p class="notice">Opening again… / আবার খুলছে…</p></main>'; sara_foot(); exit;
}
$loginError = '';
$legacyAvailable = sara_user_count() === 0 && sara_legacy_hash() !== '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !$user) {
    $mode = (string)($_POST['mode'] ?? 'email');
    if (!sara_check_csrf()) {
        $loginError = 'Please try again. / আবার চেষ্টা করুন';
    } elseif (sara_rate_locked('login', 8, 900)) {
        $loginError = 'Too many tries. Please wait 15 minutes. / ১৫ মিনিট অপেক্ষা করুন';
    } elseif ($mode === 'legacy' && $legacyAvailable) {
        if (password_verify((string)($_POST['password'] ?? ''), sara_legacy_hash())) {
            sara_rate_clear('login');
            sara_login_legacy();
            header('Location: index.php'); exit;
        }
        sara_rate_hit('login', 900);
        $loginError = 'Wrong password. Please try again. / ভুল পাসওয়ার্ড';
    } else {
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $st = sara_db()->prepare('SELECT id,name,email,password_hash,is_admin FROM users WHERE email=?');
        $st->execute([$email]);
        $row = $st->fetch();
        if ($row && password_verify((string)($_POST['password'] ?? ''), $row['password_hash'])) {
            sara_rate_clear('login');
            sara_login_user($row);
            header('Location: index.php'); exit;
        }
        sara_rate_hit('login', 900);
        $loginError = 'Email or password is not correct. / ইমেইল বা পাসওয়ার্ড ঠিক নয়';
    }
}
$csrf = sara_csrf();
if (!$user) {
    sara_head('Log in');
    sara_auth_card_open('Log in', '/ লগ ইন');
    if ($legacyAvailable) {
        echo '<p class="notice">👋 New here? Tap <b>Create account</b> below — Existing '
           . 'writing and stars will move into the first account.<br>'
           . '<span class="bn">প্রথমবার? নিচে অ্যাকাউন্ট খুলুন — আগের লেখা ও তারা সেই অ্যাকাউন্টে চলে আসবে।</span></p>';
    }
    if ($loginError) echo '<p class="err">' . htmlspecialchars($loginError) . '</p>';
    ?>
    <form method="post" autocomplete="on">
      <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf) ?>">
      <label>Email / <span class="bn">ইমেইল</span>
        <input name="email" type="email" required autocomplete="email" inputmode="email"
               placeholder="you@example.com">
      </label>
      <label>Password / <span class="bn">পাসওয়ার্ড</span>
        <input name="password" type="password" required autocomplete="current-password">
      </label>
      <button class="big-btn" type="submit">Open / খুলুন 📚</button>
    </form>
    <p><a class="big-btn" style="display:block;text-align:center;text-decoration:none" href="colour/">🎨 Colour without login / লগ ইন ছাড়াই রং করো</a></p>
    <p class="auth-links">
      <a href="forgot.php">Forgot password? / পাসওয়ার্ড ভুলে গেছেন?</a><br>
      New user? <a href="register.php"><b>Create account / অ্যাকাউন্ট খুলুন</b></a>
    </p>
    <?php if ($legacyAvailable): ?>
    <details class="legacy-box">
      <summary>Old family password / <span class="bn">পুরনো পারিবারিক পাসওয়ার্ড</span></summary>
      <form method="post">
        <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf) ?>">
        <input type="hidden" name="mode" value="legacy">
        <label>Old password / <span class="bn">পুরনো পাসওয়ার্ড</span>
          <input name="password" type="password" required autocomplete="current-password">
        </label>
        <button class="big-btn ghost" type="submit">Open with old password</button>
      </form>
      <p class="small">This old password stops working after the first account is created.</p>
    </details>
    <?php endif; ?>
    </main>
    <?php
    sara_foot();
    exit;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>Sara Learning App</title>
<meta name="description" content="Free English and Bengali early-learning books with Apple Pencil practice.">
<meta name="theme-color" content="#f2f2f7">
<link rel="manifest" href="manifest.json">
<link rel="icon" href="assets/icons/icon-192.png">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Sara Learn">
<link rel="stylesheet" href="assets/app.css?v=46"><link rel="stylesheet" href="assets/write.css?v=1"><link rel="stylesheet" href="assets/learn.css?v=1"><link rel="stylesheet" href="assets/match.css?v=1"><link rel="stylesheet" href="assets/words.css?v=2"><link rel="stylesheet" href="assets/count.css?v=1"><link rel="stylesheet" href="assets/videos.css?v=1">
</head>
<body>
<div id="app" data-csrf="<?= htmlspecialchars($csrf) ?>"
     data-user-id="<?= (int)$user['id'] ?>"
     data-user-name="<?= htmlspecialchars($user['name']) ?>"
     data-user-email="<?= htmlspecialchars($user['email']) ?>"
     data-is-admin="<?= (int)($user['is_admin'] ?? 0) ?>">
  <header id="topbar">
    <button id="btn-home" class="rb" title="Books / বই" aria-label="Books"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg></button>
    <div id="title-wrap"><div id="app-title">Sara Learning App</div><div id="app-subtitle" class="bn">সারা লার্নিং অ্যাপ</div></div>
    <div id="save-state" title="Saving state"></div>
    <button id="btn-refresh" class="rb" title="Refresh / রিফ্রেশ" aria-label="Refresh from server"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg></button>
    <button id="btn-parents" class="rb" title="Parents / অভিভাবক" aria-label="Parents and account"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"/></svg></button>
  </header>

  <section id="view-shelf" class="view">
    <div class="shelf-head">
      <h2 class="shelf-h">Choose a book <span class="bn">/ বই বেছে নাও</span></h2>
      <div id="shelf-user" class="shelf-user"></div>
    </div>
    <div id="shelf"></div>
  </section>

  <section id="view-grid" class="view hidden">
    <div class="grid-head">
      <button id="btn-grid-back" class="pill">‹ Books বই</button>
      <h2 id="grid-title"></h2>
      <button id="btn-resume" class="pill primary">Continue চালিয়ে যাও</button>
    </div>
    <div id="page-grid"></div>
  </section>

  <section id="view-page" class="view hidden">
    <div id="ptop">
      <button id="btn-pages" class="rb" aria-label="All pages / সব পাতা"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button id="btn-say" class="rb hidden" aria-label="Listen / শোনো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg></button>
      <button id="btn-guide" class="rb hidden" aria-label="Show how / দেখাও"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg></button>
      <div id="ptitle"><b id="page-title"></b><span id="page-label"></span></div>
      <button id="btn-prev" class="rb" aria-label="Previous page / আগের পাতা"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button id="btn-next" class="rb" aria-label="Next page / পরের পাতা"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
    <div id="stage">
      <div id="page-viewport">
        <div id="page-wrap">
          <img id="page-img" alt="Book page" draggable="false">
          <canvas id="draw"></canvas>
        </div>
        <div id="bravo" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.700 5.900 6.300.700-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.700z"/></svg>সাবাশ!</div>
        <div id="hint" role="status"></div>
        <button id="btn-exitmax" class="rb" aria-label="Leave full screen / ছোট করো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg></button>
      </div>
    </div>
    <div id="dock">
      <div id="pens" class="cardrow" role="group" aria-label="Tool"><button id="tool-pen" class="tool sel" title="Pencil / পেন্সিল" aria-label="Pencil / পেন্সিল"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.200-4.500L16 4.700l3.300 3.300L8.500 18.800zM13.800 6.900l3.300 3.300"/></svg></button><button id="tool-marker" class="tool" title="Marker / মার্কার" aria-label="Marker / মার্কার"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14l-3 3v3h5l2-2M9 14l7.500-9.500 4 3.500L13 18z"/></svg></button><button id="tool-eraser" class="tool" title="Eraser / মোছো" aria-label="Eraser / মোছো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19l-5-5a2 2 0 0 1 0-3l7-7a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-7 7zM8 8l8 8M9 19h11"/></svg></button></div>
      <div id="colors" class="cardrow" role="group" aria-label="Colours / রং"></div>
      <div id="sizes" class="cardrow" role="group" aria-label="Brush size / তুলির মাপ"></div>
      <div id="hist" class="cardrow"><button id="btn-undo" class="tool" title="Undo / ফেরাও" aria-label="Undo / ফেরাও"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button><button id="btn-redo" class="tool" title="Redo / আবার" aria-label="Redo / আবার"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5l4 4-4 4M20 9H10a6 6 0 0 0 0 12h3"/></svg></button></div>
      <button id="btn-star" class="tool star" title="Done / হয়েছে" aria-label="Done / হয়েছে"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.700 5.900 6.300.700-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.700z"/></svg><span class="tl">হয়েছে</span></button>
      <button id="btn-more" class="tool" aria-label="More / আরও" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button>
      <div id="more" class="cardrow"><button id="btn-zoom" class="tool" title="Zoom / বড় করো" aria-label="Zoom / বড় করো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.500 15.500L21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM10 7v6M7 10h6"/></svg><span class="tl" id="zoom-label">বড় করো</span></button><button id="btn-max" class="tool" title="Full screen / পুরো পর্দা" aria-label="Full screen / পুরো পর্দা"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg><span class="tl">পুরো পর্দা</span></button><button id="btn-photo" class="tool" title="Save photo / ছবি রাখো" aria-label="Save photo / ছবি রাখো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4zM15.500 13a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z"/></svg><span class="tl">ছবি রাখো</span></button><button id="btn-sound" class="tool" title="Sound on or off / শব্দ" aria-label="Sound on or off / শব্দ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg><span class="tl">শব্দ</span></button><button id="btn-clear" class="tool" title="Clear page / সব মোছো" aria-label="Clear page / সব মোছো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg><span class="tl">সব মোছো</span></button></div>
    </div>
  </section>
  <section id="view-draw" class="view hidden">
    <div class="grid-head"><button id="draw-back" class="pill">⬅ Books বই</button><h2>🎨 Drawing Colouring <span class="bn">/ ছবি রঙ করো</span></h2></div>
    <div id="draw-levels"></div>
    <div id="draw-grid"></div>
    <div id="draw-stage" class="hidden">
      <div id="draw-sample"></div>
      <div id="draw-wrap"><div id="draw-guide"></div><canvas id="draw-canvas"></canvas></div>
    </div>
    <div id="draw-tools" class="hidden"></div>
  </section>
</div>

<div id="modal-backdrop" class="hidden">
  <div id="modal" role="dialog" aria-modal="true">
    <div id="modal-body"></div>
  </div>
</div>
<script src="assets/say.js?v=13"></script>
<script src="assets/guide.js?v=4"></script>
<script src="assets/write.js?v=6"></script>
<script src="assets/learn.js?v=2"></script>
<script src="assets/match.js?v=1"></script>
<script src="assets/words.js?v=1"></script>
<script src="assets/count.js?v=1"></script>
<script src="assets/videos.js?v=4"></script>
<script src="assets/app.js?v=57"></script>
<script>
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
</script>
</body>
</html>
