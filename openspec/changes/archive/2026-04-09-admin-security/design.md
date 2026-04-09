## Context

The platform has a single admin user managed in a Neon PostgreSQL `admin_users` table. Authentication uses JWT (jose) with bcrypt password hashing. Currently `/api/setup` is a public, unauthenticated endpoint that unconditionally deletes and recreates the admin user — making it a permanent public backdoor. `change-credentials` does not verify the current password, and there is no recovery path.

The `admin_users` table currently holds: `id`, `username`, `password_hash`, `created_at`, `updated_at`.

## Goals / Non-Goals

**Goals:**
- Make setup idempotent and permanently lockable after credentials are customized
- Require current password verification before credential changes
- Provide a SMTP-free recovery path via security question/answer set at setup time
- Redesign the settings UI to communicate security posture clearly

**Non-Goals:**
- Multi-admin support
- Email/SMTP-based password reset
- Two-factor authentication
- Rate limiting (can be added separately)

## Decisions

### D1: Lock flag lives on `admin_users`, not a separate config table

**Decision**: Add `setup_locked BOOLEAN DEFAULT false` directly to `admin_users`.

**Rationale**: Single admin, no future multi-admin requirement stated. A config table adds a join for every setup check. The flag is semantically tied to the user record.

**Alternative considered**: `app_config(key, value)` key-value table — more flexible, but over-engineered for a single boolean on a single-user system.

---

### D2: Recovery answer stored as bcrypt hash

**Decision**: Store `recovery_answer_hash TEXT` via `bcrypt.hash(answer.toLowerCase().trim(), 10)`.

**Rationale**: Answers to security questions are low-entropy. Hashing with bcrypt makes brute-force enumeration expensive. Normalizing to lowercase+trim eliminates case/whitespace frustration.

**Alternative considered**: Plain text or SHA-256 — rejected; bcrypt is already a project dependency and provides cost-factor upgrade path.

---

### D3: Recovery Q&A collected at setup, not in settings

**Decision**: `/api/setup` request body includes `recoveryQuestion` and `recoveryAnswer`. The setup page (or API call) must supply these.

**Rationale**: User confirmed this in exploration. Recovery must be established before setup is locked — if it were settings-only, a user could lock themselves out before ever setting a recovery path.

**Alternative considered**: Allow setting recovery Q&A separately in settings after setup — creates a window where no recovery exists.

---

### D4: `setup_locked` is a one-way ratchet; recovery does not reset it

**Decision**: Once `setup_locked = true`, no API can set it back to `false`. Recovery (`/api/auth/recover`) resets the password but leaves the lock in place.

**Rationale**: The lock signals "credentials have been customized." Recovery restores access to a customized system — it doesn't revert it to factory state.

---

### D5: `change-credentials` sets `setup_locked = true` on success

**Decision**: The single credential-change event triggers the lock. No separate "confirm setup complete" action needed.

**Rationale**: The first time admin changes their credentials from the default, setup is permanently locked. This is the natural and expected trigger.

---

### D6: JWT sessions issued before a credential change remain valid until expiry (7 days)

**Decision**: Do not implement session invalidation on credential change in this change.

**Rationale**: The platform is single-admin. Stolen session + credential change is an edge case that warrants a separate change (e.g., `credentials_updated_at` in JWT). Keeping scope tight.

**Risk**: A stolen 7-day session survives a password change. Acceptable risk for now — noted in Risks.

## Risks / Trade-offs

| Risk | Mitigation |
|------|-----------|
| Admin forgets recovery answer | Normalize answer (lowercase, trim) to reduce friction. Direct DB access remains as last resort. |
| Recovery endpoint is publicly accessible | Only reveals whether a recovery question exists; answer verification uses bcrypt (expensive to brute-force). Rate limiting should be added in a follow-up change. |
| Existing sessions survive password change | Acceptable for now — single admin, short window. Document as known limitation. |
| Setup called before recovery Q&A exists | `/api/setup` must validate `recoveryQuestion` and `recoveryAnswer` are present — returns 400 if missing. |

## Migration Plan

1. Run DB migration:
   ```sql
   ALTER TABLE admin_users
     ADD COLUMN setup_locked BOOLEAN NOT NULL DEFAULT false,
     ADD COLUMN recovery_question TEXT,
     ADD COLUMN recovery_answer_hash TEXT;
   ```
2. Deploy new API routes (`/api/auth/recover`) and updated routes (`/api/setup`, `/api/auth/change-credentials`)
3. Deploy new recovery page (`/recover`)
4. Existing admin user remains functional — `setup_locked = false` until first credential change
5. Admin visits Settings, sets recovery Q&A (or `/api/setup` is re-called with Q&A to backfill)

**Rollback**: Revert code deploy; drop added columns if needed (no data loss on existing rows).

## Open Questions

- Should the recovery question be free-form text, or a dropdown of preset questions? (Current design: free-form string — simpler, more flexible)
- Should `/api/setup` backfill recovery Q&A on existing unlocked users, or require a separate migration step?
