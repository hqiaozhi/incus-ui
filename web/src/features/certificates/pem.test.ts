import { normalizeFingerprint, pemToBase64 } from './pem';

describe('pem helpers', () => {
  it('strips PEM headers and whitespace', () => {
    const pem = '-----BEGIN CERTIFICATE-----\nQUJD\nREVG\n-----END CERTIFICATE-----\n';
    expect(pemToBase64(pem)).toBe('QUJDREVG');
  });

  it('normalizes colon separated fingerprints', () => {
    expect(normalizeFingerprint('94:CE:D6:EA')).toBe('94ced6ea');
    expect(normalizeFingerprint('94ced6ea')).toBe('94ced6ea');
    expect(normalizeFingerprint(undefined)).toBe('');
  });
});
