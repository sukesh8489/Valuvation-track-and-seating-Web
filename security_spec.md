# Firestore Security Specification (Phase 0)

## 1. Data Invariants
- Only verified administrators (`isAdmin()`, bootstrapped for `sukesh9116@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) may read, list, create, update, or delete Exam Cell Seating and Central Valuation records in Firestore.
- Every document ID on single-document operations (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
- Every string field has an explicit `.size()` upper bound matching `firebase-blueprint.json`.
- Every create enforces strict `hasAll` and `hasOnly` key allowlists; every update begins with the entity validation helper and checks `affectedKeys().hasOnly(...)`.
- Every mutation enforces identity integrity (`incoming().updatedBy == request.auth.uid`) and server timestamp integrity (`incoming().updatedAt == request.time`).
- `SeatingStudent.semester` must be an integer between 1 and 8 inclusive.
- `SeatingAllocation.examSession` must be `'FN'` or `'AN'`, and `rooms` must be a bounded list (`<= 100`).

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/seating_departments/dept-1`
2. Unverified email spoof (`email: "sukesh9116@gmail.com"`, `email_verified: false`) attempting write to `/seating_students/s1`
3. Authenticated non-admin user attempting to list `/seating_students`
4. Admin creating a department with a shadow field (`isVerified: true`)
5. Admin creating a department with an oversized `name` (> 120 chars)
6. Admin creating a student with invalid semester (`semester: 9` or `semester: "3"`)
7. Admin creating a student with forged `updatedBy` UID (`updatedBy: "other-uid"`)
8. Admin creating a student with forged client `updatedAt` timestamp (not `request.time`)
9. Admin creating a document with poisoned path ID (`../etc/passwd` or 200-char string)
10. Admin updating a student with an invalid type for `rollNumber` (number instead of string)
11. Non-admin attempting to self-register in `/admins/{uid}` (`role: "admin"`)
12. Admin creating a `SeatingAllocation` with invalid `examSession: "EVENING"` or > 100 rooms
