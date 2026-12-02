# Security Specification — Dispatch, Receipt & SR Register

## 1. Data Invariants
1. **Owner Isolation**: Every `officeSettings/{uid}` and `registerEntries/{entryId}` document is strictly scoped to `request.auth.uid`. Users can only read, list, create, update, and delete their own records.
2. **Verified Identity**: All cloud operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Strict Schema & Bounds**: All strings have explicit `.size()` bounds; `seqNumber` is a positive integer; `signatureDataUrl` is validated to be either empty or a valid base64 PNG/JPEG/WebP data URI under 180KB.
4. **Immutable Ownership & Timestamps**: `ownerId`, `id`, and `createdAt` cannot be modified after creation, and `createdAt` / `updatedAt` must match `request.time`.

## 2. Adversarial Payload Matrix (Dirty Dozen)
1. Unverified email spoof (`email_verified: false`) -> `PERMISSION_DENIED`
2. Cross-user read/list on `registerEntries` (`ownerId != uid`) -> `PERMISSION_DENIED`
3. Cross-user write on `officeSettings/{otherUid}` -> `PERMISSION_DENIED`
4. Shadow field injection (`extraAdminFlag: true`) -> `PERMISSION_DENIED`
5. Owner reassignment on update (`ownerId` mutated) -> `PERMISSION_DENIED`
6. Invalid `registerType` enum (`"secret"`) -> `PERMISSION_DENIED`
7. Non-positive `seqNumber` (`0` or `-1`) -> `PERMISSION_DENIED`
8. Invalid date format (`"02-12-2026"`) -> `PERMISSION_DENIED`
9. Malicious `signatureDataUrl` (`javascript:alert(1)` or `data:text/html...`) -> `PERMISSION_DENIED`
10. Oversized `signatureDataUrl` (> 180KB) -> `PERMISSION_DENIED`
11. Backdated client `createdAt` timestamp -> `PERMISSION_DENIED`
12. Invalid/oversized document ID -> `PERMISSION_DENIED`
