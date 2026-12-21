import {
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  type User,
} from 'firebase/auth';
import { collection, deleteField, doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';

import { AccountRoles, type AccountRole } from '@/constants/account';
import { getFirebaseAuth, getFirestoreDb } from '@/config/firebase';
import { reauthenticateWithGoogle } from '@/features/auth/googleSignIn';

// Soft delete and restore. Nothing is erased: the profile is marked `deleted`, and an owner's active
// properties are switched off with `accountDeleted: true`, so a restore brings back exactly those.
// Firestore rules (users: accountDeletion/accountRestore, properties: accountDeleted) enforce all of it.

const BATCH_SIZE = 400;

export type ReauthMethod = 'password' | 'google';

/** How the signed-in user proves it is them: their password, or their Google account. */
export function getReauthMethod(user: Pick<User, 'providerData'> | null): ReauthMethod | null {
  const ids = user?.providerData.map((p) => p.providerId) ?? [];
  if (ids.includes('password')) return 'password';
  if (ids.includes(GoogleAuthProvider.PROVIDER_ID)) return 'google';
  return null;
}

export type ReauthResult = { status: 'ok' } | { status: 'cancelled' };

/** Re-checks the user's identity right before the deletion (Firebase requires a recent sign-in). */
export async function reauthenticate(method: ReauthMethod, password: string): Promise<ReauthResult> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw Object.assign(new Error('Not signed in.'), { code: 'auth/no-current-user' });
  if (method === 'password') {
    if (!user.email) throw Object.assign(new Error('No email on this account.'), { code: 'auth/invalid-email' });
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    return { status: 'ok' };
  }
  const result = await reauthenticateWithGoogle();
  return result.status === 'signed-in' ? { status: 'ok' } : { status: 'cancelled' };
}

const chunks = <T,>(items: readonly T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

async function ownedProperties(uid: string) {
  return getDocs(query(collection(getFirestoreDb(), 'properties'), where('ownerUid', '==', uid)));
}

/**
 * Deletes (soft) the account. An owner's properties are switched off first, while the profile is
 * still active (the rules need that); the profile is marked deleted last, so a failure part-way
 * leaves a working account and the same call can simply be run again.
 */
export async function deleteAccount(uid: string, role: AccountRole): Promise<void> {
  const db = getFirestoreDb();
  if (role === AccountRoles.Owner) {
    const snap = await ownedProperties(uid);
    // Already switched off by the owner: leave as is, so a restore does not turn it back on.
    const active = snap.docs.filter((d) => d.data().status !== 'inactive');
    for (const group of chunks(active, BATCH_SIZE)) {
      const batch = writeBatch(db);
      group.forEach((d) => batch.update(d.ref, { status: 'inactive', accountDeleted: true, updatedAt: serverTimestamp() }));
      await batch.commit();
    }
  }
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { status: 'deleted', deletedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await batch.commit();
}

/**
 * Restores the account. The profile comes back first (the rules need an active profile to edit a
 * property), then the properties that were switched off by the deletion.
 */
export async function restoreAccount(uid: string, role: AccountRole): Promise<void> {
  await restoreProfile(uid);
  if (role === AccountRoles.Owner) await restoreProperties(uid);
}

async function restoreProfile(uid: string): Promise<void> {
  const db = getFirestoreDb();
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    status: 'active',
    deletedAt: deleteField(),
    restoredAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Switches back on the properties the deletion switched off. Safe to run again. */
export async function restoreProperties(uid: string): Promise<void> {
  const db = getFirestoreDb();
  const snap = await ownedProperties(uid);
  const off = snap.docs.filter((d) => d.data().accountDeleted === true);
  for (const group of chunks(off, BATCH_SIZE)) {
    const batch = writeBatch(db);
    group.forEach((d) => batch.update(d.ref, { status: 'active', accountDeleted: false, updatedAt: serverTimestamp() }));
    await batch.commit();
  }
}
