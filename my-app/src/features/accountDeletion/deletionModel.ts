// Pure rules of the delete-account flow. No React, no Firebase.
import { AccountRoles, type AccountRole } from '@/constants/account';

/** The word the user must type on the last step. */
export const DELETE_CONFIRM_WORD = 'DELETE';

export const DELETION_STEPS = ['review', 'acknowledge', 'confirm'] as const;
export type DeletionStep = (typeof DELETION_STEPS)[number];

/** Optional, to help us improve; never required. */
export const DELETION_REASONS = [
  'I no longer need HOSTELL',
  'I found another service',
  'Privacy concerns',
  'The app is hard to use',
  'Something else',
] as const;

export const isDeleteWordTyped = (input: string): boolean => input.trim().toUpperCase() === DELETE_CONFIRM_WORD;

/** What the user is agreeing to, by role. Every entry must be ticked before the last step. */
export function acknowledgements(role: AccountRole): readonly string[] {
  return role === AccountRoles.Owner
    ? [
        'My account will be deleted and I will be signed out.',
        'All my properties will be hidden from tenants and from the public listings.',
        'I can sign in again later and restore my account, properties and history.',
      ]
    : [
        'My account will be deleted and I will be signed out.',
        'I will lose access to my current stay, rent records and requests until I restore my account.',
        'I can sign in again later and restore my account and stay history.',
      ];
}

/** What happens, by role, for the first step. */
export function consequences(role: AccountRole): readonly { title: string; body: string }[] {
  return role === AccountRoles.Owner
    ? [
        { title: 'Your properties go offline', body: 'Every active property is switched off. It disappears from discovery and the website, and its tenants lose access to it.' },
        { title: 'Nothing is erased straight away', body: 'Your properties, rooms, tenant records, rent history and reviews are kept, so you can see your history and restore everything.' },
        { title: 'You can come back', body: 'Sign in with the same account at any time and choose Restore account.' },
      ]
    : [
        { title: 'You are signed out', body: 'You will no longer be able to use HOSTELL with this account, and owners will not be able to match your phone number to a resident.' },
        { title: 'Your stay history is kept', body: 'Your stays and requests are kept, so you can see your history and restore the account.' },
        { title: 'You can come back', body: 'Sign in with the same account at any time and choose Restore account.' },
      ];
}

/** "21 December 2026", or null when the date is unknown. */
export function formatDeletedOn(ms: number | null): string | null {
  return ms === null ? null : new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}
