# Pawhaven Firestore Security Specification

## 1. Data Invariants
1. **Master Gate & PII Isolation**: `users/{userId}`, `reports/{reportId}`, and `adoption_requests/{requestId}` contain personally identifiable information (email, contact number, home address) and must NEVER be publicly readable or listable. Only the verified document owner (`accountId == request.auth.uid`) or the verified Admin (`jhonrouvickatienza@gmail.com` with `email_verified == true`) may read them.
2. **Adoption Integrity**: An adoption request cannot exist without a valid `animalId` that currently exists in `/animals/{animalId}`, must declare `agreedHomeVisit == true`, `agreedLifetimeCare == true`, `agreedPrivacy == true`, and must start with `status == 'pending'`.
3. **Report Integrity**: Every rescue report must start with `status == 'new'`, valid urgency, valid contact length, and server-verified `createdAt == request.time`.
4. **Zero-PII Public Tracking**: `tracking/{code}` stores only `code`, `kind`, `label`, `status`, `createdAt`, `updatedAt`. `list` is strictly `false` to prevent enumeration; `get` is permitted only for valid code formats (`RP-XXXXXX` / `AD-XXXXXX`).
5. **Admin Exclusivity**: Only the verified admin may create, update, or delete `/animals/{animalId}`, update `/stats/public`, or change report/adoption statuses. Users cannot self-assign admin roles in `/users/{userId}`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly match `request.time` on creation, and `createdAt` must remain immutable on updates.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin Role**: `users/u1` create with `role: "admin"` -> DENIED.
2. **Identity Spoofing on Report**: `reports/r1` create as Google user `u1` with `accountId: "u2"` -> DENIED.
3. **Ghost Field Injection (Shadow Update)**: `reports/r1` create with extra field `isVerified: true` -> DENIED (`hasOnly` check).
4. **Email Spoofing**: Admin write attempt with `email: "jhonrouvickatienza@gmail.com"` and `email_verified: false` -> DENIED.
5. **Unauthenticated Animal Creation**: Anonymous/unverified write to `animals/a1` -> DENIED.
6. **Orphaned Adoption Request**: `adoption_requests/ad1` create pointing to non-existent `animalId: "nonexistent-id"` -> DENIED (`exists()` check).
7. **State Shortcutting on Report**: `reports/r1` create with `status: "rescued"` -> DENIED.
8. **State Shortcutting on Adoption**: `adoption_requests/ad1` create with `status: "approved"` -> DENIED.
9. **Resource Poisoning via Oversized ID**: `reports/<200-char-invalid-id>` create -> DENIED (`isValidId`).
10. **PII Blanket Read**: Non-owner authenticated user attempting `get` or `list` on `reports` or `adoption_requests` -> DENIED.
11. **Tracking List Scraping**: Any non-admin user attempting `list` on `tracking` -> DENIED.
12. **Client Timestamp Forgery**: Creating `reports/r1` with a forged past `createdAt` instead of `request.time` -> DENIED.
