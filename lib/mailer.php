<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

function sara_app_url(): string {
    $cfg = sara_config();
    if (!empty($cfg['app_url'])) return rtrim((string)$cfg['app_url'], '/');
    // Never build reset links from the request's Host header: it can be forged.
    return 'https://sara.gourfresh.net';
}
/** Send the password-reset email. Returns true when handed to the mailer. */
function sara_send_reset_mail(string $email, string $name, string $token): bool {
    $cfg = sara_config();
    $link = sara_app_url() . '/reset.php?token=' . urlencode($token);
    $subject = 'Sara Learning App — reset your password / পাসওয়ার্ড বদলান';
    $body = "Hello $name,\n\n"
        . "Someone asked to reset the password for your Sara Learning App account ($email).\n"
        . "Tap this link within 1 hour to choose a new password:\n\n$link\n\n"
        . "If you did not ask for this, ignore this email — your password stays the same.\n\n"
        . "নমস্কার $name,\n"
        . "আপনার Sara Learning App অ্যাকাউন্টের পাসওয়ার্ড বদলানোর অনুরোধ এসেছে।\n"
        . "১ ঘণ্টার মধ্যে এই লিঙ্কে চাপ দিয়ে নতুন পাসওয়ার্ড দিন:\n\n$link\n\n"
        . "আপনি না চাইলে এই ইমেইল উপেক্ষা করুন — পাসওয়ার্ড আগেরটাই থাকবে।\n\n"
        . "— Sara Learning App (sara.gourfresh.net)\n";
    $from = (string)$cfg['mail_from'];
    $fromName = (string)$cfg['mail_from_name'];
    if (!empty($cfg['mail_log_file'])) { // local test capture only
        return (bool)file_put_contents((string)$cfg['mail_log_file'],
            "To: $email\nFrom: $fromName <$from>\nSubject: $subject\n\n$body\n---\n", FILE_APPEND);
    }
    $headers = [
        'From: ' . $fromName . ' <' . $from . '>',
        'Reply-To: ' . $from,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'X-Mailer: SaraLearningApp',
    ];
    $ok = @mail($email, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body,
                implode("\r\n", $headers), '-f' . $from);
    if (!$ok) error_log('Sara reset mail failed to send (recipient domain only logged)');
    return $ok;
}
