<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/migrate.php';

function sara_is_https(): bool {
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}
/** Let this user's other requests run: PHP allows only one open session at a time. */
function sara_session_release(): void {
    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    $GLOBALS['sara_session_released'] = true;
}
function sara_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    if (!empty($GLOBALS['sara_session_released'])) return; // $_SESSION stays readable
    session_set_cookie_params([
        'lifetime' => 0, 'path' => '/', 'httponly' => true,
        'samesite' => 'Lax', 'secure' => sara_is_https(),
    ]);
    session_name('sara_learn');
    session_start();
}
function sara_csrf(): string {
    sara_session();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}
function sara_check_csrf(): bool {
    sara_session();
    $given = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf'] ?? '');
    return is_string($given) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $given);
}
function sara_ip(): string { return (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'); }

/** Simple DB rate limit: returns true when the action is currently locked. */
function sara_rate_locked(string $action, int $max, int $windowSec): bool {
    try {
        $st = sara_db()->prepare('SELECT attempts, last_at FROM rate_limits WHERE ip=? AND action=?');
        $st->execute([sara_ip(), $action]);
        $r = $st->fetch();
        return $r && (int)$r['attempts'] >= $max && strtotime($r['last_at']) > time() - $windowSec;
    } catch (Throwable $e) { return false; }
}
function sara_rate_hit(string $action, int $windowSec): void {
    try {
        sara_db()->prepare(
            'INSERT INTO rate_limits (ip, action, attempts) VALUES (?,?,1)
             ON DUPLICATE KEY UPDATE attempts = IF(last_at < NOW() - INTERVAL ? SECOND, 1, attempts + 1)'
        )->execute([sara_ip(), $action, $windowSec]);
    } catch (Throwable $e) {}
}
function sara_rate_clear(string $action): void {
    try { sara_db()->prepare('DELETE FROM rate_limits WHERE ip=? AND action=?')
        ->execute([sara_ip(), $action]); } catch (Throwable $e) {}
}

function sara_user_count(): int {
    try { return (int)sara_db()->query('SELECT COUNT(*) c FROM users')->fetch()['c']; }
    catch (Throwable $e) { return 0; }
}
function sara_legacy_hash(): string {
    try {
        $st = sara_db()->prepare("SELECT v FROM settings WHERE k='parent_password_hash'");
        $st->execute(); return (string)($st->fetch()['v'] ?? '');
    } catch (Throwable $e) { return ''; }
}
/** Current user row, or ['id'=>0,...] for the pre-registration legacy login. */
function sara_current_user(): ?array {
    sara_migrate();
    sara_session();
    if (!empty($_SESSION['user_id'])) {
        try {
            $st = sara_db()->prepare('SELECT id,name,email,is_admin FROM users WHERE id=?');
            $st->execute([(int)$_SESSION['user_id']]);
            $u = $st->fetch();
            if ($u) { $u['id'] = (int)$u['id']; $u['is_admin'] = (int)$u['is_admin']; return $u; }
        } catch (Throwable $e) {
            // Never drop the session because of a database hiccup.
            error_log('Sara user lookup failed: ' . $e->getMessage());
            throw new SaraUnavailable('database', 0, $e);
        }
        unset($_SESSION['user_id']); // the account really no longer exists
    }
    if (!empty($_SESSION['legacy'])) {
        return ['id' => 0, 'name' => 'Family', 'email' => '', 'is_admin' => 0, 'legacy' => true];
    }
    $token = $_COOKIE['sara_remember'] ?? '';
    if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
        try {
            $st = sara_db()->prepare(
                'SELECT u.id,u.name,u.email,u.is_admin FROM remember_tokens t
                 JOIN users u ON u.id = t.user_id
                 WHERE t.token_hash=? AND t.expires_at > NOW()');
            $st->execute([hash('sha256', $token)]);
            $u = $st->fetch();
            if ($u) {
                $_SESSION['user_id'] = (int)$u['id'];
                $u['id'] = (int)$u['id']; $u['is_admin'] = (int)$u['is_admin'];
                return $u;
            }
        } catch (Throwable $e) {
            error_log('Sara remember lookup failed: ' . $e->getMessage());
            throw new SaraUnavailable('database', 0, $e);
        }
    }
    return null;
}
/** Database is temporarily unavailable: this is NOT the same as "logged out". */
class SaraUnavailable extends RuntimeException {}

/** Cheap check for image requests: uses the session only, no database query. */
function sara_session_has_user(): bool {
    sara_session();
    return !empty($_SESSION['user_id']) || !empty($_SESSION['legacy']);
}
function sara_logged_in(): bool { return sara_current_user() !== null; }
function sara_login_user(array $user, bool $remember = true): void {
    sara_session();
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$user['id'];
    unset($_SESSION['legacy']);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    if ($remember) {
        $token = bin2hex(random_bytes(32));
        sara_db()->prepare('INSERT INTO remember_tokens (token_hash, user_id, expires_at)
                            VALUES (?,?,DATE_ADD(NOW(), INTERVAL 180 DAY))')
            ->execute([hash('sha256', $token), (int)$user['id']]);
        setcookie('sara_remember', $token, [
            'expires' => time() + 180 * 86400, 'path' => '/', 'httponly' => true,
            'samesite' => 'Lax', 'secure' => sara_is_https(),
        ]);
    }
}
function sara_login_legacy(): void {
    sara_session();
    session_regenerate_id(true);
    $_SESSION['legacy'] = true;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}
function sara_logout(): void {
    sara_session();
    $token = $_COOKIE['sara_remember'] ?? '';
    if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
        try { sara_db()->prepare('DELETE FROM remember_tokens WHERE token_hash=?')
            ->execute([hash('sha256', $token)]); } catch (Throwable $e) {}
    }
    setcookie('sara_remember', '', ['expires' => time() - 3600, 'path' => '/',
        'httponly' => true, 'samesite' => 'Lax', 'secure' => sara_is_https()]);
    $_SESSION = [];
    session_destroy();
}
/**
 * First registered user claims all legacy (user_id=0) progress and becomes
 * admin; the old single parent password is then disabled for good.
 */
function sara_claim_legacy(int $userId): void {
    $db = sara_db();
    $db->prepare('UPDATE page_work SET user_id=? WHERE user_id=0')->execute([$userId]);
    $db->prepare('UPDATE book_state SET user_id=? WHERE user_id=0')->execute([$userId]);
    try {
        $st = $db->prepare("SELECT v FROM settings WHERE k='app_pencilOnly'");
        $st->execute(); $v = $st->fetch()['v'] ?? null;
        if ($v !== null) {
            $db->prepare('INSERT IGNORE INTO user_settings (user_id,k,v) VALUES (?,?,?)')
               ->execute([$userId, 'pencilOnly', $v]);
        }
    } catch (Throwable $e) {}
    $db->exec("DELETE FROM settings WHERE k='parent_password_hash'");
}
function sara_register_user(string $name, string $email, string $password): array {
    $db = sara_db();
    $first = (int)$db->query('SELECT COUNT(*) FROM users')->fetchColumn() === 0; // must fail loudly, never default to admin
    $db->prepare('INSERT INTO users (name,email,password_hash,is_admin) VALUES (?,?,?,?)')
       ->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT), $first ? 1 : 0]);
    $id = (int)$db->lastInsertId();
    if ($first) sara_claim_legacy($id);
    return ['id' => $id, 'name' => $name, 'email' => $email, 'is_admin' => $first ? 1 : 0];
}
