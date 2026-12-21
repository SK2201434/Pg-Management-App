import { collection, collectionGroup, doc, getDoc, getDocs, query, where } from 'firebase/firestore';

import { AccountRoles, type AccountRole } from '@/constants/account';
import { getFirestoreDb } from '@/config/firebase';

// Read-only history for a deleted account (the rules allow exactly these reads while `deleted`).

export type OwnerHistoryProperty = { id: string; name: string; location: string | null; residents: { name: string; room: string | null; moveInMs: number | null }[] };
export type TenantHistoryStay = { propertyId: string; propertyName: string; location: string | null; joinedMs: number | null; checkInMs: number | null; checkOutMs: number | null };
export type AccountHistory =
  | { role: 'owner'; properties: OwnerHistoryProperty[] }
  | { role: 'tenant'; stays: TenantHistoryStay[] };

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const ms = (v: unknown): number | null => (typeof (v as { toMillis?: unknown } | null)?.toMillis === 'function' ? (v as { toMillis: () => number }).toMillis() : null);

export async function fetchAccountHistory(uid: string, role: AccountRole): Promise<AccountHistory> {
  const db = getFirestoreDb();
  if (role === AccountRoles.Owner) {
    const props = await getDocs(query(collection(db, 'properties'), where('ownerUid', '==', uid)));
    const properties = await Promise.all(
      props.docs.map(async (p): Promise<OwnerHistoryProperty> => {
        const res = await getDocs(query(collection(db, 'properties', p.id, 'residents'), where('ownerUid', '==', uid)));
        return {
          id: p.id,
          name: text(p.data().name) ?? 'Property',
          location: text(p.data().location),
          residents: res.docs
            .map((r) => ({
              name: text(r.data().name) ?? 'Resident',
              room: text(r.data().roomNumber) ? `Room ${text(r.data().roomNumber)}` : null,
              moveInMs: ms(r.data().moveInDate),
            }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        };
      }),
    );
    return { role: 'owner', properties: properties.sort((a, b) => a.name.localeCompare(b.name)) };
  }

  const members = await getDocs(query(collectionGroup(db, 'members'), where('tenantUid', '==', uid)));
  const stays = await Promise.all(
    members.docs.map(async (m): Promise<TenantHistoryStay> => {
      const propertyId = text(m.data().propertyId) ?? m.ref.parent.parent?.id ?? '';
      let name = 'Property';
      let location: string | null = null;
      try {
        const p = await getDoc(doc(db, 'properties', propertyId));
        name = text(p.data()?.name) ?? name;
        location = text(p.data()?.location);
      } catch {
        // The property may no longer be readable; the stay is still listed.
      }
      return { propertyId, propertyName: name, location, joinedMs: ms(m.data().joinedAt), checkInMs: ms(m.data().checkInAt), checkOutMs: ms(m.data().checkOutAt) };
    }),
  );
  return { role: 'tenant', stays: stays.sort((a, b) => (b.joinedMs ?? 0) - (a.joinedMs ?? 0)) };
}
