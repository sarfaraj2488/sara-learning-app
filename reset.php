<?php
declare(strict_types=1);
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/layout.php';
if (!sara_installed()) { header('Location: install.php'); exit; }
sara_migrate();
$token = (string)($_GET['token'] ?? ($_POST['token'] ?? ''));
$error = ''; $done = false; $valid = false; $resetRow = null;
if (preg_match('/^[a-f0-9]{64}$/', $token)) {
    try {
        $st = sara_db()->prepare(
            'SELECT r.id, r.user_id FROM password_resets r
             WHERE r.token_hash=? AND r.used_at IS NULL AND r.expires_at > NOW()');
        $st->execute([hash('sha256', $token)]);
        $resetRow = $st->fetch() ?: null;
        $valid = $resetRow !== null;
    } catch (Throwable $e) {}
}
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $pw = (string)($_POST['password'] ?? '');
    $pw2 = (string)($_POST['password2'] ?? '');
    if (!sara_check_csrf()) $error = 'Please try again. / আবার চেষ্টা করুন';
    elseif (sara_rate_locked('reset', 10, 3600)) $error = 'Too many tries. Please wait a little. / একটু অপেক্ষা করুন';
    elseif (!$valid) $error = 'This link is old or already used. Please ask for a new link. / লিঙ্কটি পুরনো, নতুন লিঙ্ক চান';
    elseif (strlen($pw) < 6) $error = 'Password must be at least 6 characters. / পাসওয়ার্ড কমপক্ষে ৬ অক্ষর';
    elseif ($pw !== $pw2) $error = 'Passwords do not match. / পাসওয়ার্ড মিলছে না';
    else {
        try {
            $db = sara_db();
            $db->prepare('UPDATE users SET password_hash=? WHERE id=?')
               ->execute([password_hash($pw, PASSWORD_DEFAULT), (int)$resetRow['user_id']]);
            $db->prepare('UPDATE password_resets SET used_at=NOW() WHERE id=?')
               ->execute([(int)$resetRow['id']]);
            // Old remember cookies stop working after a reset.
            $db->prepare('DELETE FROM remember_tokens WHERE user_id=?')
               ->execute([(int)$resetRow['user_id']]);
            sara_rate_clear('reset');
            $done = true;
        } catch (Throwable $e) {
            error_log('Sara reset failed: ' . $e->getMessage());
            $error = 'Something went wrong. Please try again. / আবার চেষ্টা করুন';
        }
    }
    if ($error) sara_rate_hit('reset', 3600);
}
sara_head('New password');
sara_auth_card_open('New password', '/ নতুন পাসওয়ার্ড');
if ($done) {
    echo '<p class="ok">✅ Password changed! Now log in with your new password.<br>'
       . '<span class="bn">পাসওয়ার্ড বদলে গেছে! নতুন পাসওয়ার্ড দিয়ে লগ ইন করুন।</span></p>'
       . '<a class="big-btn" href="index.php">Log in / লগ ইন 📚</a>';
} elseif (!$valid && $_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo '<p class="err">This link is old or already used.<br><span class="bn">লিঙ্কটি পুরনো বা আগেই ব্যবহার হয়েছে।</span></p>'
       . '<a class="big-btn" href="forgot.php">Ask for a new link / নতুন লিঙ্ক চান 📧</a>';
} else {
    if ($error) echo '<p class="err">' . htmlspecialchars($error) . '</p>';
    ?>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= htmlspecialchars(sara_csrf()) ?>">
      <input type="hidden" name="token" value="<?= htmlspecialchars($token) ?>">
      <label>New password / <span class="bn">নতুন পাসওয়ার্ড</span>
        <input name="password" type="password" required minlength="6" autocomplete="new-password">
      </label>
      <label>New password again / <span class="bn">আবার নতুন পাসওয়ার্ড</span>
        <input name="password2" type="password" required minlength="6" autocomplete="new-password">
      </label>
      <button class="big-btn" type="submit">Save new password / সেভ করুন ✅</button>
    </form>
    <?php
}
?>
</main>
<?php sara_foot(); ?>
