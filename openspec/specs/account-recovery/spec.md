# account-recovery Specification

## Purpose
TBD - created by archiving change admin-security. Update Purpose after archive.
## Requirements
### Requirement: Recovery question is publicly readable
`GET /api/auth/recover` SHALL return the recovery question for the admin user without authentication, so a locked-out admin can see what question to answer.

#### Scenario: Recovery question returned
- **WHEN** `GET /api/auth/recover` is called
- **THEN** response is `200` with `{ recoveryQuestion: "<question text>" }`

#### Scenario: No recovery question set
- **WHEN** `GET /api/auth/recover` is called and `recovery_question` is null
- **THEN** response is `404` with `{ error: "No recovery question has been set up" }`

### Requirement: Recovery resets password via security answer
`POST /api/auth/recover` SHALL accept `{ answer, newPassword }`. The system SHALL normalize the answer (lowercase, trim), bcrypt-verify it against `recovery_answer_hash`, and if valid, update the password and create a new session. `setup_locked` SHALL remain `true` after recovery.

#### Scenario: Successful recovery
- **WHEN** `POST /api/auth/recover` is called with correct `answer` and valid `newPassword`
- **THEN** admin password is updated to the new password hash
- **THEN** a new session cookie is set
- **THEN** `setup_locked` remains `true`
- **THEN** response is `200` with `{ success: true }`

#### Scenario: Recovery rejected with wrong answer
- **WHEN** `POST /api/auth/recover` is called with an incorrect answer
- **THEN** response is `401` with `{ error: "Incorrect recovery answer" }`
- **THEN** no data is modified

#### Scenario: Recovery rejected when newPassword too short
- **WHEN** `POST /api/auth/recover` is called with correct answer but `newPassword` shorter than 6 characters
- **THEN** response is `400` with `{ error: "Password must be at least 6 characters" }`

### Requirement: Recovery page is publicly accessible
`GET /recover` SHALL render a public page that fetches and displays the recovery question and provides a form to submit the answer and new password.

#### Scenario: Recovery page shows question
- **WHEN** unauthenticated user visits `/recover`
- **THEN** page displays the recovery question from `GET /api/auth/recover`
- **THEN** form accepts answer and new password fields
- **THEN** on success, user is redirected to `/admin`

