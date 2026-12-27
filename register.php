<?php
declare(strict_types=1);
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/layout.php';
if (!sara_installed()) { header('Location: install.php'); exit; }
sara_migrate();
if (sara_logged_in() && !isset($_SESSION['legacy'])) { header('Location: index.php'); exit; }
$cfg = sara_config();
$first = sara_user_count() === 0;
$error = ''; $name = ''; $email = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim((string)($_POST['name'] ?? ''));
    $email = strtolower(trim((string)($_POST['email'] ?? '')));
    $pw = (string)($_POST['password'] ?? '');
    $pw2 = (string)($_POST['password2'] ?? '');
    if (!sara_check_csrf()) $error = 'Please try again. / আবার চেষ্টা করুন';
    elseif (sara_rate_locked('register', 5, 3600)) $error = 'Too many tries. Please wait a little. / একটু অপেক্ষা করুন';
    elseif ($name === '' || mb_strlen($name) > 120) $error = 'Please write your name. / আপনার নাম লিখুন';
    elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) $error = 'Please write a correct email. / সঠিক ইমেইল লিখুন';
    elseif (strlen($pw) < 6) $error = 'Password must be at least 6 characters. / পাসওয়ার্ড কমপক্ষে ৬ অক্ষর';
    elseif ($pw !== $pw2) $error = 'Passwords do not match. / পাসওয়ার্ড মিলছে না';
    elseif (!empty($cfg['require_invite_code']) &&
            !hash_equals((string)$cfg['invite_code'], (string)($_POST['invite'] ?? '')))
        $error = 'Invite code is not correct. / আমন্ত্রণ কোড ঠিক নয়';
    else {
        try {
            $st = sara_db()->prepare('SELECT id FROM users WHERE email=?');
            $st->execute([$email]);
            if ($st->fetch()) {
                $error = 'This email already has an account. Please log in. / এই ইমেইলে অ্যাকাউন্ট আছে, লগ ইন করুন';
            } else {
                $user = sara_register_user($name, $email, $pw);
                sara_rate_clear('register');
                sara_login_user($user);
                header('Location: index.php');
                exit;
            }
        } catch (Throwable $e) {
            error_log('Sara register failed: ' . $e->getMessage());
            $error = 'Something went wrong. Please try again. / আবার চেষ্টা করুন';
        }
    }
    if ($error) sara_rate_hit('register', 3600);
}
sara_head('Create account');
sara_auth_card_open('Create account', '/ নতুন অ্যাকাউন্ট');
if ($first && sara_legacy_hash() !== '') {
    echo '<p class="notice">👋 First account here? Existing writing and stars will move '
       . 'into this first account automatically.<br><span class="bn">প্রথম অ্যাকাউন্টে আগের লেখা ও তারা নিজে থেকে চলে আসবে।</span></p>';
}
if ($error) echo '<p class="err">' . htmlspecialchars($error) . '</p>';
?>
<form method="post" autocomplete="on">
  <input type="hidden" name="csrf" value="<?= htmlspecialchars(sara_csrf()) ?>">
  <label>Your name / <span class="bn">আপনার নাম</span>
    <input name="name" type="text" required maxlength="120" autocomplete="name"
           value="<?= htmlspecialchars($name) ?>" placeholder="e.g. Rahim">
  </label>
  <label>Email / <span class="bn">ইমেইল</span>
    <input name="email" type="email" required autocomplete="email" inputmode="email"
           value="<?= htmlspecialchars($email) ?>" placeholder="you@example.com">
  </label>
  <label>Password / <span class="bn">পাসওয়ার্ড</span>
    <input name="password" type="password" required minlength="6" autocomplete="new-password">
  </label>
  <label>Password again / <span class="bn">আবার পাসওয়ার্ড</span>
    <input name="password2" type="password" required minlength="6" autocomplete="new-password">
  </label>
  <?php if (!empty($cfg['require_invite_code'])): ?>
  <label>Invite code / <span class="bn">আমন্ত্রণ কোড</span>
    <input name="invite" type="text" required autocomplete="off">
  </label>
  <?php endif; ?>
  <button class="big-btn" type="submit">Create account / অ্যাকাউন্ট খুলুন 📚</button>
</form>
<p class="auth-links">Already have an account? <a href="index.php">Log in / লগ ইন</a></p>
</main>
<?php sara_foot(); ?>
