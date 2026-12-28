import { describe, expect, it } from 'vitest';
import { actingSchool, forSchool } from './acting';

describe('the school the super admin is editing', () => {
  it('is read from the address, not from the other school pages', () => {
    expect(actingSchool('/dashboard/admin/schools/abc/fees')).toBe('abc');
    expect(actingSchool('/dashboard/admin/schools/abc')).toBe('abc');
    for (const p of ['', '/new', '/upload', '/'])
      expect(actingSchool(`/dashboard/admin/schools${p}`)).toBeNull();
    expect(actingSchool('/dashboard/school/fees')).toBeNull();
  });
  it('is added to the school addresses only, and once', () => {
    expect(forSchool('/manage/school', 'abc')).toBe('/manage/school?id=abc');
    expect(forSchool('/subscriptions/mine?kind=school', 'abc')).toBe(
      '/subscriptions/mine?kind=school&id=abc',
    );
    expect(forSchool('/enquiries/inbox/school?id=x', 'abc')).toBe('/enquiries/inbox/school?id=x');
    for (const p of ['/lists', '/enquiries/1', '/manage/institution', '/plans'])
      expect(forSchool(p, 'abc')).toBe(p);
    expect(forSchool('/manage/school', null)).toBe('/manage/school');
  });
});
