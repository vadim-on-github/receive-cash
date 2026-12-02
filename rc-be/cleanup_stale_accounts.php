<?php
// Opportunistic cleanup of abandoned email registrations. Starting
// registration inserts a passwordless users row and nothing deletes it when
// the flow is simply abandoned - there is no cron. Instead of a scheduled
// job, every Nth call to the registration endpoint prunes rows whose
// verification code expired at least a day ago, so the table stays bounded
// without a separate process.
//
// The DELETE only matches rows that never had a password in either column -
// the second NULL is the legacy-migration guard, exactly as in
// delete_new_account.php: an upgraded account has password IS NULL but
// password_hash set and must never be deleted. The one-day grace past code
// expiry keeps rows that could still be finishing a slow verification.

const STALE_ACCOUNT_PRUNE_ONE_IN = 5; // run on a portion of registration requests
const STALE_ACCOUNT_GRACE_DAYS = 1;    // keep this long past code expiry

require_once 'db.php';

/** occasionally DELETE passwordless rows whose verification code expired long ago; never throws */
function cleanup_stale_accounts(mysqli $conn): void
{
    // shared-nothing PHP: no persistent state to count with, so random
    // sampling decides which request pays for the DELETE
    if (random_int(1, STALE_ACCOUNT_PRUNE_ONE_IN) !== 1) {
        return;
    }

    try {
        db_query(
            $conn,
            'DELETE FROM users
             WHERE password IS NULL
               AND password_hash IS NULL
               AND verif_code_expires_at IS NOT NULL
               AND verif_code_expires_at < NOW() - INTERVAL ' . STALE_ACCOUNT_GRACE_DAYS . ' DAY'
        );
    } catch (Throwable $e) {
        // cleanup must never break the registration request; the next
        // sampled call retries
    }
}
