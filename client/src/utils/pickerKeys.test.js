import { describe, expect, test } from 'vitest';
import { pickerKeyAction } from './pickerKeys';

// index -1 arama kutusunu, 0 ve sonrası sonuç listesindeki sırayı gösterir.
describe('müşteri seçicide klavye', () => {
  test.each([
    ['tek sonuçta Enter onu seçer', 'Enter', 1, -1, { select: 0 }],
    ['birden çok sonuçta Enter ilk sonuca geçer', 'Enter', 3, -1, { focus: 0, prevent: true }],
    ['sonuç yokken Enter formu göndermez', 'Enter', 0, -1, { focus: null, prevent: true }],
    ['aşağı ok ilk sonuca geçer', 'ArrowDown', 3, -1, { focus: 0 }],
    ['sonuç yokken aşağı ok bir şey yapmaz', 'ArrowDown', 0, -1, null],
    ['listede aşağı ok bir sonrakine geçer', 'ArrowDown', 3, 0, { focus: 1 }],
    ['son sonuçta aşağı ok yerinde kalır', 'ArrowDown', 3, 2, { focus: 2 }],
    ['ilk sonuçta yukarı ok arama kutusuna döner', 'ArrowUp', 3, 0, { focus: -1 }],
    ['sonuçta Enter tarayıcıya bırakılır (düğme tıklanır)', 'Enter', 3, 1, null],
    ['harf tuşları etkilenmez', 'a', 3, -1, null],
  ])('%s', (_ad, key, count, index, expected) => {
    expect(pickerKeyAction(key, count, index)).toEqual(expected);
  });
});
