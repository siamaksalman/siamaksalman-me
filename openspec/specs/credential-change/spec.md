# credential-change Specification

## Purpose
TBD - created by archiving change admin-security. Update Purpose after archive.
## Requirements
### Requirement: Current password required for credential change
`POST /api/auth/change-credentials` SHALL require a `currentPassword` field. The system SHALL bcrypt-verify `currentPassword` against the stored hash before applying any update. If verification fails, the update SHALL be rejected with `401`.

#### Scenario: Credential change succeeds with correct current password
- **WHEN** authenticated admin POSTs `{ currentPassword, newUsername, newPassword }` with a valid current password
- **THEN** username and password are updated
- **THEN** a new session is created for the updated username
- **THEN** `setup_locked` is set to `true` on the admin user row
- **THEN** response is `200` with `{ success: true }`

#### Scenario: Credential change rejected with wrong current password
- **WHEN** authenticated admin POSTs `{ currentPassword, newUsername, newPassword }` with an incorrect current password
- **THEN** response is `401` with `{ error: "Current password is incorrect" }`
- **THEN** no data is modified

#### Scenario: Credential change rejected when currentPassword missing
- **WHEN** authenticated admin POSTs without `currentPassword` field
- **THEN** response is `400` with `{ error: "Current password is required" }`

### Requirement: Credential change sets setup lock
On any successful credential change, the system SHALL set `setup_locked = true` on the admin user. This is permanent and cannot be reversed via any API.

#### Scenario: Setup locked after first credential change
- **WHEN** credential change succeeds
- **THEN** `setup_locked = true` on the admin user row
- **THEN** subsequent calls to `POST /api/setup` return `403`

