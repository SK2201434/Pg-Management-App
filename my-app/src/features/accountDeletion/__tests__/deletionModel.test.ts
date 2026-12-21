import { AccountRoles } from '@/constants/account';
import { acknowledgements, consequences, DELETE_CONFIRM_WORD, formatDeletedOn, isDeleteWordTyped } from '../deletionModel';

describe('isDeleteWordTyped', () => {
  it('accepts the word in any case, ignoring surrounding spaces', () => {
    expect(isDeleteWordTyped(DELETE_CONFIRM_WORD)).toBe(true);
    expect(isDeleteWordTyped('  delete ')).toBe(true);
  });
  it('rejects anything else', () => {
    expect(isDeleteWordTyped('')).toBe(false);
    expect(isDeleteWordTyped('DELET')).toBe(false);
    expect(isDeleteWordTyped('DELETE ME')).toBe(false);
  });
});

describe('role copy', () => {
  it('has acknowledgements and consequences for both roles, and mentions properties only for owners', () => {
    for (const role of [AccountRoles.Owner, AccountRoles.Tenant]) {
      expect(acknowledgements(role).length).toBeGreaterThan(0);
      expect(consequences(role).length).toBeGreaterThan(0);
    }
    expect(acknowledgements(AccountRoles.Owner).join(' ')).toMatch(/propert/i);
    expect(acknowledgements(AccountRoles.Tenant).join(' ')).not.toMatch(/propert/i);
  });
});

describe('formatDeletedOn', () => {
  it('is null for an unknown date and text otherwise', () => {
    expect(formatDeletedOn(null)).toBeNull();
    expect(formatDeletedOn(Date.UTC(2026, 11, 21, 12))).toMatch(/2026/);
  });
});
