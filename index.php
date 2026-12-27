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
<meta name="theme-color" content="#6d28d9">
<link rel="manifest" href="manifest.json">
<link rel="icon" href="assets/icons/icon-192.png">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Sara Learn">
<link rel="stylesheet" href="assets/app.css?v=40">
</head>
<body>
<div id="app" data-csrf="<?= htmlspecialchars($csrf) ?>"
     data-user-id="<?= (int)$user['id'] ?>"
     data-user-name="<?= htmlspecialchars($user['name']) ?>"
     data-user-email="<?= htmlspecialchars($user['email']) ?>"
     data-is-admin="<?= (int)($user['is_admin'] ?? 0) ?>">
  <header id="topbar">
    <button id="btn-home" class="tbtn" title="Books / বই" aria-label="Books">🏠</button>
    <div id="title-wrap"><div id="app-title">Sara Learning App</div><div id="app-subtitle" class="bn">সারা লার্নিং অ্যাপ</div></div>
    <div id="save-state" title="Saving state"></div>
    <button id="btn-refresh" class="tbtn" title="Refresh / রিফ্রেশ" aria-label="Refresh from server">↻</button>
    <button id="btn-parents" class="tbtn" title="Parents / অভিভাবক" aria-label="Parents and account">⚙️</button>
  </header>

  <section id="view-shelf" class="view">
    <div class="shelf-head">
      <h2 class="shelf-h">Choose a book <span class="bn">/ বই বেছে নাও</span> 📚</h2>
      <div id="shelf-user" class="shelf-user"></div>
    </div>
    <div id="shelf"></div>
  </section>

  <section id="view-grid" class="view hidden">
    <div class="grid-head">
      <button id="btn-grid-back" class="pill">⬅ Books বই</button>
      <h2 id="grid-title"></h2>
      <button id="btn-resume" class="pill primary">▶ Continue চালিয়ে যাও</button>
    </div>
    <div id="page-grid"></div>
  </section>

  <section id="view-page" class="view hidden">
    <div id="stage">
      <button id="btn-prev" class="nav-arrow" aria-label="Previous page">◀</button>
      <div id="page-viewport">
        <div id="page-wrap">
          <img id="page-img" alt="Book page" draggable="false">
          <canvas id="draw"></canvas>
        </div>
        <button id="btn-say" class="hidden" aria-label="Listen / শোনো"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>শোনো</button>
        <div id="page-chip"><span id="page-label"></span><span id="pencil-note"></span></div>
      </div>
      <button id="btn-next" class="nav-arrow" aria-label="Next page">▶</button>
    </div>
    <div id="dock">
      <div id="colors" class="dock-row colors-row" aria-label="Colours"></div>
      <div class="dock-row tools-row">
        <button id="btn-pages" class="tool" title="All pages"><span class="tic">▦</span><span class="tlabel">Pages</span></button>
        <div id="sizes" class="sizes" aria-label="Brush size"></div>
        <button id="tool-pen" class="tool sel" title="Pencil"><span class="tic">✏️</span><span class="tlabel">Pencil</span></button>
        <button id="tool-marker" class="tool" title="Marker"><span class="tic">🖍️</span><span class="tlabel">Marker</span></button>
        <button id="tool-eraser" class="tool" title="Eraser"><span class="tic">🧽</span><span class="tlabel">Eraser</span></button>
        <button id="btn-undo" class="tool" title="Undo"><span class="tic">↩️</span><span class="tlabel">Undo</span></button>
        <button id="btn-redo" class="tool" title="Redo"><span class="tic">↪️</span><span class="tlabel">Redo</span></button>
        <button id="btn-clear" class="tool" title="Clear page"><span class="tic">🗑️</span><span class="tlabel">Clear</span></button>
        <button id="btn-zoom" class="tool" title="Zoom"><span class="tic">🔍</span><span class="tlabel" id="zoom-label">Fit</span></button>
        <button id="btn-max" class="tool" title="Full screen"><span class="tic">⛶</span><span class="tlabel">Full</span></button>
        <button id="btn-photo" class="tool" title="Save photo"><span class="tic">📸</span><span class="tlabel">Photo</span></button>
        <button id="btn-sound" class="tool" title="Writing sound"><span class="tic">🔊</span><span class="tlabel">Sound</span></button>
        <button id="btn-star" class="tool star" title="Done star"><span class="tic">⭐</span><span class="tlabel">Done</span></button>
      </div>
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
<script src="assets/say.js?v=1"></script>
<script src="assets/app.js?v=40"></script>
<script>
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
</script>
</body>
</html>
