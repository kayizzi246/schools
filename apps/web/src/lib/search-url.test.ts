import { describe, expect, it } from 'vitest';
import { categoryOfPath, searchHref, toCategory } from './search-url';

describe('searchHref', () => {
  it('puts the category in the path and drops it from the query', () => {
    expect(searchHref({ category: 'institutions', q: 'nursing' })).toBe('/institutions?q=nursing');
    expect(searchHref(new URLSearchParams('category=materials&price=FREE'))).toBe('/materials?price=FREE');
  });
  it('defaults to schools and drops empty values', () => {
    expect(searchHref({ q: '', where: undefined })).toBe('/schools');
    expect(searchHref({ category: 'nope', q: 'x' })).toBe('/schools?q=x');
  });
  it('an explicit category wins and repeated keys are kept', () => {
    expect(searchHref(new URLSearchParams('district=a&district=b&category=schools'), 'materials')).toBe(
      '/materials?district=a&district=b',
    );
  });
});

describe('categoryOfPath / toCategory', () => {
  it('only the exact category paths are search pages', () => {
    expect(categoryOfPath('/schools')).toBe('schools');
    expect(categoryOfPath('/schools/kampala')).toBeNull();
    expect(toCategory('institutions')).toBe('institutions');
    expect(toCategory(null)).toBe('schools');
  });
});

describe('section pages', () => {
  it('a section filter goes to the section page', () => {
    expect(searchHref({ category: 'schools', level: 'PRIMARY', q: 'x' })).toBe('/schools/primary?q=x');
    expect(searchHref({ level: 'O_LEVEL,A_LEVEL' })).toBe('/schools/secondary');
    expect(searchHref({ schoolType: 'INTERNATIONAL_SCHOOL' })).toBe('/schools/international');
    expect(searchHref({ schoolType: 'INTERNATIONAL_SCHOOL', level: 'PRIMARY' })).toBe(
      '/schools/international?level=PRIMARY',
    );
    expect(searchHref({ category: 'institutions', type: 'UNIVERSITY' })).toBe('/universities');
    expect(searchHref({ category: 'materials', type: 'PAST_PAPER', price: 'FREE' })).toBe(
      '/materials/past-papers?price=FREE',
    );
  });
  it('other or several values stay on the category page', () => {
    expect(searchHref({ level: 'O_LEVEL' })).toBe('/schools?level=O_LEVEL');
    expect(searchHref({ level: 'PRIMARY,O_LEVEL' })).toBe('/schools?level=PRIMARY%2CO_LEVEL');
    expect(searchHref({ category: 'materials', type: 'NOTES,VIDEO' })).toBe('/materials?type=NOTES%2CVIDEO');
  });
  it('section paths belong to their category', () => {
    expect(categoryOfPath('/colleges')).toBe('institutions');
    expect(categoryOfPath('/materials/videos')).toBe('materials');
  });
});
