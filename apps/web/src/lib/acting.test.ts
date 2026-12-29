import { describe, expect, it } from 'vitest';
import { acting, actingId, forListing } from './acting';

describe('the school the super admin is editing', () => {
  it('is read from the address, not from the other school pages', () => {
    expect(actingId('/dashboard/admin/schools/abc/fees')).toBe('abc');
    expect(actingId('/dashboard/admin/schools/abc')).toBe('abc');
    for (const p of ['', '/new', '/upload', '/']) expect(actingId(`/dashboard/admin/schools${p}`)).toBeNull();
    expect(actingId('/dashboard/school/fees')).toBeNull();
    expect(acting('/dashboard/admin/institutions/xyz/photos')).toEqual({ kind: 'institution', id: 'xyz' });
    expect(acting('/dashboard/admin/institutions/new')).toBeNull();
  });
  it('is added to the school addresses only, and once', () => {
    expect(forListing('/manage/school', 'abc')).toBe('/manage/school?id=abc');
    expect(forListing('/subscriptions/mine?kind=school', 'abc')).toBe(
      '/subscriptions/mine?kind=school&id=abc',
    );
    expect(forListing('/enquiries/inbox/school?id=x', 'abc')).toBe('/enquiries/inbox/school?id=x');
    for (const p of ['/lists', '/enquiries/1', '/admin/institutions', '/plans'])
      expect(forListing(p, 'abc')).toBe(p);
    expect(forListing('/manage/institution/photos', 'abc')).toBe('/manage/institution/photos?id=abc');
    expect(forListing('/manage/school', null)).toBe('/manage/school');
  });
});
