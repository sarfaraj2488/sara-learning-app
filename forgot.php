<?php
declare(strict_types=1);
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/mailer.php';
require_once __DIR__ . '/lib/layout.php';
if (!sara_installed()) { header('Location: install.php'); exit; }
sara_migrate();
$sent = false; $error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = strtolower(trim((string)($_POST['email'] ?? '')));
    if (!sara_check_csrf()) {
        $error = 'Please try again. / আবার চেষ্টা করুন';
    } elseif (sara_rate_locked('forgot', 5, 3600)) {
        $error = 'Too many tries. Please wait a little. / একটু অপেক্ষা করুন';
    } else {
        sara_rate_hit('forgot', 3600);
        // Generic response always: never reveal whether the email exists.
        $sent = true;
        if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
            try {
                $st = sara_db()->prepare('SELECT id,name,email FROM users WHERE email=?');
                $st->execute([$email]);
                $user = $st->fetch();
                if ($user) {
                    $token = bin2hex(random_bytes(32));
                    sara_db()->prepare('INSERT INTO password_resets (user_id, token_hash, expires_at)
                                        VALUES (?,?,DATE_ADD(NOW(), INTERVAL 1 HOUR))')
                        ->execute([(int)$user['id'], hash('sha256', $token)]);
                    sara_send_reset_mail($user['email'], $user['name'], $token);
                }
            } catch (Throwable $e) {
                error_log('Sara forgot failed: ' . $e->getMessage());
            }
        }
    }
}
sara_head('Forgot password');
sara_auth_card_open('Forgot password?', '/ পাসওয়ার্ড ভুলে গেছেন?');
if ($sent) {
    echo '<p class="ok">📧 If this email has an account, a reset link is on its way. '
       . 'Please check your inbox (and spam folder). The link works for 1 hour.<br>'
       . '<span class="bn">এই ইমেইলে অ্যাকাউন্ট থাকলে রিসেট লিঙ্ক পাঠানো হয়েছে। ইনবক্স ও স্প্যাম দেখুন। লিঙ্ক ১ ঘণ্টা কাজ করবে।</span></p>';
} else {
    if ($error) echo '<p class="err">' . htmlspecialchars($error) . '</p>';
    ?>
    <p class="auth-sub">Write your email. We will mail you a link to make a new password.<br>
    <span class="bn">আপনার ইমেইল লিখুন। নতুন পাসওয়ার্ডের লিঙ্ক ইমেইলে পাঠাব।</span></p>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= htmlspecialchars(sara_csrf()) ?>">
      <label>Email / <span class="bn">ইমেইল</span>
        <input name="email" type="email" required autocomplete="email" inputmode="email"
               placeholder="you@example.com">
      </label>
      <button class="big-btn" type="submit">Send reset link / লিঙ্ক পাঠান 📧</button>
    </form>
    <?php
}
?>
<p class="auth-links"><a href="index.php">← Back to log in / লগ ইনে ফিরুন</a></p>
</main>
<?php sara_foot(); ?>
