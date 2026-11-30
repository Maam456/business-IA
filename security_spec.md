# Security Specification – Orbit AI Firestore Rules

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document (`users`, `private`, `projects`, `tasks`, `drafts`, `calendar`) belongs to a single verified `userId` matching `request.auth.uid` and stores an immutable `ownerId == request.auth.uid`.
2. **PII Split Isolation**: Email and photo URL live exclusively in `/users/{userId}/private/info` and are only readable/writable by `userId == request.auth.uid` with verified email.
3. **Referential Integrity**: A `RoadmapTask`, `ContentDraft`, or `CalendarEntry` cannot be created unless its parent `userId` profile and `projectId` project exist and belong to `request.auth.uid`.
4. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Terminal State Locking**: Once a `BusinessProject` reaches `status: "archived"` or a `CalendarEntry` reaches `status: "publiee"`, it cannot be mutated further via update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get(/users/userA/projects/proj1)`. Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant List**: User B queries `list(/users/userA/drafts)`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A creates `/users/userA/projects/p1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true` or `tier: "enterprise"`. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Bypass**: Unauthenticated or `email_verified: false` user writes `/users/userA/projects/p1`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning**: User A writes `/users/userA/projects/bad$id..1500chars`. Expected: `PERMISSION_DENIED`.
7. **Orphaned Task Creation**: User A creates `/users/userA/projects/nonexistent/tasks/t1`. Expected: `PERMISSION_DENIED`.
8. **Orphaned Draft Creation**: User A creates `/users/userA/drafts/d1` referencing `projectId: "nonexistent"`. Expected: `PERMISSION_DENIED`.
9. **Client-Forged Timestamp**: User A creates project with `createdAt` set to a past client date instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A updates `/users/userA/projects/p1` changing `createdAt` or `ownerId`. Expected: `PERMISSION_DENIED`.
11. **Terminal State Mutation**: User A updates `/users/userA/calendar/c1` after `status == "publiee"`. Expected: `PERMISSION_DENIED`.
12. **Unbounded Array / Resource Exhaustion**: User A creates project with `channels` array of 20 items or 10KB `title`. Expected: `PERMISSION_DENIED`.
