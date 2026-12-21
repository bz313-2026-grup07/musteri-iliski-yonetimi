import { describe, expect, test } from 'vitest';
import { formatBytes, formatDate, formatDuration, formatTime } from './format';

describe('görüşme süresi', () => {
  test.each([
    [0, '0 dk'], [null, '0 dk'], [1, '1 sn'], [59, '59 sn'], [60, '1 dk'], [61, '1 dk 1 sn'],
    [3599, '59 dk 59 sn'], [3600, '1 sa 0 dk'], [3661, '1 sa 1 dk'],
  ])('%p saniye → %s', (seconds, expected) => expect(formatDuration(seconds)).toBe(expected));
});

describe('dosya boyutu', () => {
  test.each([
    [0, '0 B'], [1023, '1023 B'], [1024, '1 KB'], [1024 * 1024 - 1, '1024 KB'],
    [1024 * 1024, '1,0 MB'], [10 * 1024 * 1024, '10,0 MB'],
  ])('%p bayt → %s', (bytes, expected) => expect(formatBytes(bytes)).toBe(expected));
});

describe('tarih ve saat gösterimi', () => {
  // "2026-12-01" new Date ile UTC sayılırsa bazı saat dilimlerinde 30 Kasım görünür.
  test.each([['2026-12-01', '1 Ara 2026'], ['2026-12-31', '31 Ara 2026'], ['2028-02-29', '29 Şub 2028']])(
    '%s gün kaymadan gösterilir', (iso, expected) => expect(formatDate(iso)).toBe(expected),
  );

  test.each([
    ['2026-12-07T20:59:00Z', '23:59'], ['2026-12-07T21:00:00Z', '00:00'], ['2026-12-07T06:30:00Z', '09:30'],
  ])('%s İstanbul saatiyle %s', (value, expected) => expect(formatTime(value)).toBe(expected));
});
