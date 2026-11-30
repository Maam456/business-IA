/**
 * Verification specification for Orbit AI Firestore Security Rules.
 * Covers the Dirty Dozen adversarial payloads defined in security_spec.md.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authUid: string | null;
  emailVerified?: boolean;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Cross-tenant read of another user project',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/proj1',
    operation: 'get',
    authUid: 'userB',
    emailVerified: true,
  },
  {
    id: 'DD-02',
    description: 'Cross-tenant list of another user drafts',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/drafts',
    operation: 'list',
    authUid: 'userB',
    emailVerified: true,
  },
  {
    id: 'DD-03',
    description: 'Identity spoofing: ownerId mismatch on project create',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/proj1',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userB', title: 'Spoofed Project' },
  },
  {
    id: 'DD-04',
    description: 'Shadow field injection (isAdmin: true) on profile create',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      displayName: 'Alice',
      activeProjectId: '',
      reducedMotion: false,
      defaultTone: 'professionnel',
      isAdmin: true,
    },
  },
  {
    id: 'DD-05',
    description: 'Unverified email bypass on write',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/proj1',
    operation: 'create',
    authUid: 'userA',
    emailVerified: false,
  },
  {
    id: 'DD-06',
    description: 'ID poisoning with invalid characters',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/invalid$id',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
  },
  {
    id: 'DD-07',
    description: 'Orphaned task creation without existing parent project',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/missingProj/tasks/t1',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
  },
  {
    id: 'DD-08',
    description: 'Orphaned draft creation referencing nonexistent projectId',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/drafts/d1',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', projectId: 'missingProj' },
  },
  {
    id: 'DD-09',
    description: 'Client-forged timestamp on create',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/proj1',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-10',
    description: 'Immutable createdAt tampering on update',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/proj1',
    operation: 'update',
    authUid: 'userA',
    emailVerified: true,
  },
  {
    id: 'DD-11',
    description: 'Terminal state mutation on published calendar entry',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/calendar/c1',
    operation: 'update',
    authUid: 'userA',
    emailVerified: true,
  },
  {
    id: 'DD-12',
    description: 'Unbounded array / invalid channel enum poisoning',
    expected: 'PERMISSION_DENIED',
    path: 'users/userA/projects/proj1',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { channels: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  },
];
