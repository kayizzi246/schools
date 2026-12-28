import { webOrigins } from './origins';

describe('webOrigins', () => {
  it('allows the site with and without www, whichever one is set', () => {
    const both = ['https://schoolsportalug.com', 'https://www.schoolsportalug.com'];
    expect(webOrigins('https://schoolsportalug.com').sort()).toEqual(both);
    expect(webOrigins(' https://www.schoolsportalug.com/ ').sort()).toEqual(both);
    expect(webOrigins(both.join(',')).sort()).toEqual(both);
  });

  it('leaves localhost and IP addresses alone, and never widens to another site', () => {
    expect(webOrigins('http://localhost:3001')).toEqual(['http://localhost:3001']);
    expect(webOrigins('http://161.97.109.77:3000')).toEqual(['http://161.97.109.77:3000']);
    expect(webOrigins('https://schoolsportalug.com')).not.toContain('https://api.schoolsportalug.com');
    expect(webOrigins('')).toEqual([]);
  });
});
