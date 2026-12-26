## 1. Database Migration

- [x] 1.1 Add `setup_locked BOOLEAN NOT NULL DEFAULT false` column to `admin_users`
- [x] 1.2 Add `recovery_question TEXT` column to `admin_users`
- [x] 1.3 Add `recovery_answer_hash TEXT` column to `admin_users`
- [ ] 1.4 Run migration against Neon DB and verify schema

## 2. Auth Library (`lib/auth.ts`)

- [x] 2.1 Add `updateAdminCredentials` to accept and verify `currentPassword` before updating; set `setup_locked = true` on success
- [x] 2.2 Add `verifyRecoveryAnswer(answer: string): Promise<{ valid: boolean; userId: string } | null>` — normalizes answer (lowercase, trim), bcrypt-compares against stored hash
- [x] 2.3 Add `getRecoveryQuestion(): Promise<string | null>` — fetches recovery question for the admin user
- [x] 2.4 Add `setRecoveryCredentials(userId, question, answerHash)` helper used by setup

## 3. API: `/api/setup`

- [x] 3.1 Parse `recoveryQuestion` and `recoveryAnswer` from request body; return `400` if missing
- [x] 3.2 Check if admin user exists: return `409` if `setup_locked = false`, `403` if `setup_locked = true`
- [x] 3.3 On first-time creation: hash recovery answer and store alongside `recovery_question`
- [x] 3.4 Remove the `DELETE FROM admin_users` line (no more reset behavior)

## 4. API: `/api/auth/change-credentials`

- [x] 4.1 Add `currentPassword` to request body parsing; return `400` if missing
- [x] 4.2 Fetch current admin user row to get `password_hash`; bcrypt-verify `currentPassword`; return `401` on mismatch
- [x] 4.3 Call updated `updateAdminCredentials` which sets `setup_locked = true` on success

## 5. API: `/api/auth/recover`

- [x] 5.1 Create `app/api/auth/recover/route.ts` with `GET` handler returning `{ recoveryQuestion }` or `404`
- [x] 5.2 Add `POST` handler: validate `answer` + `newPassword`, call `verifyRecoveryAnswer`, update password, create session; keep `setup_locked = true`
- [x] 5.3 Return `401` on wrong answer, `400` on short password, `200` with `{ success: true }` on success

## 6. Recovery Page (`/recover`)

- [x] 6.1 Create `app/recover/page.tsx` — public client page; fetches recovery question on mount
- [x] 6.2 Render recovery question, answer input, new password + confirm password fields
- [x] 6.3 On success, redirect to `/admin`; on failure, display inline error

## 7. Settings UI Redesign (`app/admin/settings/page.tsx`)

- [x] 7.1 Add "Current Password" field to the change-credentials form (before new username/password)
- [x] 7.2 Add security status badge: show "Setup Locked" or "Setup Unlocked" based on API response
- [x] 7.3 Add lock warning: "Saving will permanently lock the setup endpoint"
- [x] 7.4 Add link to `/recover` page for locked-out scenarios
- [x] 7.5 Apply frontend-design skill: redesign card layout with clear visual hierarchy, password strength indicator, inline field validation feedback
- [x] 7.6 Add `GET /api/auth/status` (or reuse session) to surface `setup_locked` state in the UI

## 8. Verification

- [ ] 8.1 Test: `POST /api/setup` (first call with Q&A) → 200
- [ ] 8.2 Test: `POST /api/setup` (second call, unlocked) → 409
- [ ] 8.3 Test: Change credentials with wrong current password → 401
- [ ] 8.4 Test: Change credentials correctly → 200, `setup_locked = true`
- [ ] 8.5 Test: `POST /api/setup` after lock → 403
- [ ] 8.6 Test: `GET /api/auth/recover` → returns question
- [ ] 8.7 Test: `POST /api/auth/recover` with wrong answer → 401
- [ ] 8.8 Test: `POST /api/auth/recover` with correct answer → 200, can log in with new password
- [ ] 8.9 Test: After recovery, `setup_locked` is still `true`
