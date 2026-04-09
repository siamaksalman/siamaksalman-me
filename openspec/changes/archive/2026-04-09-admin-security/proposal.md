## Why

The `/api/setup` endpoint is an unauthenticated public route that deletes and recreates the admin user with a hardcoded default password (`admin123`) on every call — a permanent backdoor anyone can exploit. Additionally, credentials can be changed without verifying the current password, and there is no recovery path if the admin is locked out.

## What Changes

- **`/api/setup`** becomes idempotent: returns `409` if admin already exists, `403` if setup is locked
- **`setup_locked` flag** on `admin_users` — flipped to `true` on first credential change; setup can never reset credentials after this point
- **Recovery Q&A** collected during setup (`recovery_question` + `recovery_answer_hash` stored on the user row); used to reset password without email/SMTP
- **`/api/auth/change-credentials`** requires `currentPassword` field; bcrypt-verified before update; sets `setup_locked = true` on success
- **`/api/auth/recover`** — public endpoint: verifies recovery answer → resets password; setup lock stays in place
- **`/recover`** — public page presenting the recovery question form
- **Settings UI** — redesigned with current-password field and security status indicators (frontend-design enhanced)

## Capabilities

### New Capabilities

- `setup-lock`: One-time setup enforcement — tracks whether admin credentials have been customized; blocks `/api/setup` permanently once locked
- `credential-change`: Authenticated credential update requiring current password verification; triggers setup lock on success
- `account-recovery`: Security-question-based password recovery for locked-out admins; answer verified via bcrypt; does not unlock setup

### Modified Capabilities

## Impact

- **DB migration**: `admin_users` table gains `setup_locked BOOLEAN DEFAULT false`, `recovery_question TEXT`, `recovery_answer_hash TEXT`
- **`/api/setup`**: Logic change — idempotency check + lock check added
- **`/api/auth/change-credentials`**: New `currentPassword` field required; sets `setup_locked = true`
- **`lib/auth.ts`**: `updateAdminCredentials` signature update; new `verifyRecoveryAnswer` helper
- **New route**: `app/api/auth/recover/route.ts`
- **New page**: `app/recover/page.tsx`
- **Settings page**: `app/admin/settings/page.tsx` — form redesign
