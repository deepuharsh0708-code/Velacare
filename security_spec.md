# Security Specification & Invariants

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every health profile, prescription diagnosis, checkup report, medicine item, and care contact resides strictly beneath `/users/{userId}` and can only be read, listed, created, updated, or deleted when `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`.
2. **PII Isolation**: Email addresses, phone numbers, allergies, and medical summaries live exclusively inside owner-scoped `/users/{userId}` paths—never in public or shared collections.
3. **Immutable Identity & Timestamps**: `ownerId` / `uid` and `createdAt` cannot be modified after creation, and server timestamps (`request.time`) are enforced on writes.
4. **Bounded Sizes & Key Whitelists**: Every string, array, and document key set is bounded and strictly allowlisted to prevent shadow fields or oversized payloads.

## 2. Adversarial "Dirty Dozen" Payloads
1. **Cross-User Profile Read**: Authenticated user A requests `get /users/userB` -> Denied (`userId != auth.uid`).
2. **Shadow Field on Profile**: Payload includes `isAdmin: true` -> Denied (`hasOnly` rejects unknown keys).
3. **Unverified Email Write**: Token with `email_verified: false` writes prescription -> Denied (`email_verified == true` required).
4. **Spoofed Owner on Medicine**: Payload under `/users/userA/medicines/m1` sets `ownerId: "userB"` -> Denied (`ownerId == request.auth.uid`).
5. **Client-Forged Timestamp**: Create medicine with `createdAt` != `request.time` -> Denied.
6. **Oversized ID Poisoning**: Document ID with 200 characters or `$` characters -> Denied (`isValidId` regex + max 128).
7. **Invalid Timing Slot Enum**: Medicine `timingSlot: "MidnightSnack"` -> Denied (`in ['Morning', 'Afternoon', 'Evening', 'Night']`).
8. **Invalid Phone Injection**: CareContact phone `"javascript:alert(1)"` -> Denied (regex `^[+0-9\s\-()]{5,32}$`).
9. **Array Flood on Prescription**: `possibleCauses` array with 15 entries -> Denied (`size() <= 8`).
10. **Immutable Owner Mutation**: Update medicine changing `ownerId` -> Denied (`affectedKeys().hasOnly(...)` + `incoming().ownerId == existing().ownerId`).
11. **Oversized Summary Payload**: Prescription `diagnosisSummary` > 1200 chars -> Denied (`.size() <= 1200`).
12. **Blanket List Query by Stranger**: User B lists `/users/userA/careContacts` -> Denied (`isOwner(userId)` required).
