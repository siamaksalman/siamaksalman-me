# setup-lock Specification

## Purpose
TBD - created by archiving change admin-security. Update Purpose after archive.
## Requirements
### Requirement: Setup collects recovery credentials
`POST /api/setup` SHALL require `recoveryQuestion` (string) and `recoveryAnswer` (string) in the request body. The answer SHALL be normalized (lowercase, trimmed) and stored as a bcrypt hash. Setup SHALL return `400` if either field is missing or empty.

#### Scenario: Setup succeeds with recovery Q&A
- **WHEN** `POST /api/setup` is called with `{ recoveryQuestion, recoveryAnswer }` and no admin user exists
- **THEN** admin user is created with `setup_locked = false`, `recovery_question` stored as plain text, `recovery_answer_hash` stored as bcrypt hash of the normalized answer
- **THEN** response is `200` with `{ success: true, user: { id, username } }`

#### Scenario: Setup rejected when recovery fields missing
- **WHEN** `POST /api/setup` is called without `recoveryQuestion` or `recoveryAnswer`
- **THEN** response is `400` with `{ error: "Recovery question and answer are required" }`

### Requirement: Setup is idempotent when unlocked
`POST /api/setup` SHALL return `409` (without modifying any data) if an admin user already exists and `setup_locked = false`.

#### Scenario: Second setup call is rejected
- **WHEN** `POST /api/setup` is called and admin user already exists with `setup_locked = false`
- **THEN** response is `409` with `{ error: "Admin already exists. Use settings to change credentials." }`
- **THEN** no data is modified

### Requirement: Setup is permanently blocked when locked
`POST /api/setup` SHALL return `403` if `setup_locked = true` on the admin user row, regardless of request body.

#### Scenario: Setup blocked after lock
- **WHEN** `POST /api/setup` is called and admin user has `setup_locked = true`
- **THEN** response is `403` with `{ error: "Setup is locked. Admin credentials have been customized." }`
- **THEN** no data is modified

