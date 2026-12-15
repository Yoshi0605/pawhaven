# Pawhaven Firestore Security Specification

## 1. Data Invariants
1. **Master Gate & PII Isolation**: `users/{userId}`, `reports/{reportId}`, `adoption_requests/{requestId}`, and `privacy_requests/{requestId}` contain personally identifiable information (email, phone, street address) and must NEVER be publicly readable or listable. Only the verified document owner (`accountId == request.auth.uid`) or authorized operations personnel (`Super Admin` / `Staff`) may read them.
2. **Role-Based Access Hierarchy**:
   - **Super Admin / Founder**: Bootstrapped emails `houtarouoreki521@gmail.com` and `jhonrouvickatienza@gmail.com` (`email_verified == true`) or active `staff_roles/{uid}` with `role == 'super_admin'`. Can manage `staff_roles`, finalize adoption approvals/rejections, resolve privacy requests, delete records, and manage all operations.
   - **Shelter Staff / Rescue Coordinator**: Active `staff_roles/{uid}` with `role == 'staff'`. Can review/verify/dispatch/close `reports`, create/update `animals` care stages, move adoption applications to `screening`, update `tracking` and `stats/public`, and append `audit_logs`. Cannot alter `staff_roles` or finalize adoption approvals.
   - **Veterinarian / Medical Partner**: Active `staff_roles/{uid}` with `role == 'vet'`. Can ONLY update medical and rabies compliance fields on `animals` (`vaccinated`, `rabiesVaccinated`, `rabiesDate`, `dewormed`, `spayedNeutered`, `quarantineStatus`, `biteHistory`, `medicalNotes`, `updatedAt`) and append `audit_logs`. Cannot modify adoption status, reports, or roles.
   - **Verified Member**: Authenticated Google user with `email_verified == true`. Can submit `reports`, submit verified permanent `adoption_requests`, submit `privacy_requests`, and read their own records.
   - **Emergency Guest Reporter**: Unauthenticated field reporter submitting urgent stray sightings (`accountType == 'emergency_guest'`). Can create a `new` report and its atomic `tracking/{code}` entry, without read/list access to PII collections.
3. **Adoption Integrity**: Permanent adoption requests require verified Google Sign-In (`email_verified == true`), an existing `animalId` in `/animals/{animalId}`, `age >= 18`, all four compliance consents (`agreedHomeVisit`, `agreedLifetimeCare`, `agreedRabiesCompliance`, `agreedPrivacy`) set to `true`, and `status == 'pending'`.
4. **Zero-PII Public Tracking**: `tracking/{code}` stores only `code`, `kind`, `label`, `status`, `summaryNote`, `createdAt`, `updatedAt`. `list` is strictly `false` to prevent enumeration; `get` is permitted only for valid code formats (`RP-XXXXXX` / `AD-XXXXXX`).
5. **Immutable Audit Trail**: `audit_logs/{logId}` is append-only (`create` by authorized operations personnel with `actorUid == request.auth.uid` and `createdAt == request.time`). `update` and `delete` are strictly `false`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on creation, and `createdAt` must remain immutable on updates.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin Role in Users**: `users/u1` create with `role: "super_admin"` -> DENIED.
2. **Unauthorized Staff Role Escalation**: Non-super-admin user creating `staff_roles/u1` with `role: "staff"` -> DENIED.
3. **Identity Spoofing on Report**: `reports/RP-ABC123` create as Google user `u1` with `accountId: "u2"` -> DENIED.
4. **Ghost Field Injection (Shadow Update)**: `reports/RP-ABC123` create with extra field `isVerified: true` -> DENIED (`hasOnly` check).
5. **Email Spoofing**: Write attempt with `email: "houtarouoreki521@gmail.com"` and `email_verified: false` -> DENIED.
6. **Vet Privilege Escalation**: Veterinarian attempting to update `careStage` or `name` on `animals/a1` -> DENIED (`affectedKeys().hasOnly` restriction).
7. **Unauthenticated Adoption Request**: Anonymous user attempting to create `adoption_requests/AD-ABC123` -> DENIED.
8. **Orphaned Adoption Request**: `adoption_requests/AD-ABC123` create pointing to non-existent `animalId: "missing-pet"` -> DENIED (`exists()` check).
9. **State Shortcutting on Report**: `reports/RP-ABC123` create with `status: "rescued"` -> DENIED.
10. **Audit Log Tampering**: Any user (even Super Admin) attempting to update or delete `audit_logs/log1` -> DENIED.
11. **Tracking List Scraping**: Non-staff user attempting `list` on `tracking` -> DENIED.
12. **Client Timestamp Forgery**: Creating `reports/RP-ABC123` with a forged past `createdAt` instead of `request.time` -> DENIED.
