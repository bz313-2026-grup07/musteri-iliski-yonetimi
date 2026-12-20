// Klavyeyle seçim: arama kutusunda Enter formu göndermez. Tek sonuç varsa onu seçer, birden çoksa ilk sonuca geçer.
// Ok tuşları sonuçlar arasında gezdirir, yukarı ok ilk sonuçtan arama kutusuna döner.
export function pickerKeyAction(key, resultCount, index) {
  if (index === -1) {
    if (key === 'Enter') return resultCount === 1 ? { select: 0 } : { focus: resultCount > 0 ? 0 : null, prevent: true };
    if (key === 'ArrowDown' && resultCount > 0) return { focus: 0 };
    return null;
  }
  if (key === 'ArrowDown') return { focus: Math.min(index + 1, resultCount - 1) };
  if (key === 'ArrowUp') return { focus: index - 1 };
  return null;
}
