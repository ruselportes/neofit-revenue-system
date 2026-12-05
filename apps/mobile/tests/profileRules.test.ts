import { describe, expect, it } from 'vitest';
import { avatarPathFor, base64ToBytes, contactProblem, nameProblem } from '../src/profileRules';

describe('what members and staff may change', () => {
  it('accepts the contact numbers the desktop accepts, and an empty one', () => {
    for (const ok of ['09171234567', '+63 917 123 4567', '(082) 123-4567', '']) expect(contactProblem(ok)).toBeNull();
    expect(contactProblem('call me')).toMatch(/only have digits/);
    expect(contactProblem('12345')).toMatch(/7 to 15 digits/);
    expect(contactProblem('1234567890123456')).toMatch(/7 to 15 digits/);
  });

  it('accepts names with letters only, like the desktop', () => {
    expect(nameProblem('Ana Reyes')).toBeNull();
    expect(nameProblem("Ma. Cristina O'Neil-Cruz")).toBeNull();
    expect(nameProblem('Ñiño Peña')).toBeNull();
    expect(nameProblem('A')).toMatch(/at least 2 letters/);
    expect(nameProblem('Ana 2')).toMatch(/no numbers/);
  });
});

describe('profile photos', () => {
  it('stores each new photo under the person’s own folder with a new name', () => {
    expect(avatarPathFor('u1', 1700000000000)).toBe('u1/1700000000000.jpg');
  });

  it('turns base64 into the same bytes as Node does', () => {
    for (const text of ['', 'a', 'ab', 'abc', 'abcd', 'hello world!', 'ÿ\u0000\u0080 binary']) {
      const b64 = Buffer.from(text, 'latin1').toString('base64');
      expect(Array.from(base64ToBytes(b64))).toEqual(Array.from(Buffer.from(text, 'latin1')));
    }
    const jpegStart = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(Array.from(base64ToBytes(jpegStart.toString('base64')))).toEqual(Array.from(jpegStart));
  });
});
