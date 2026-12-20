import { describe, expect, test } from 'vitest';
import { MENU } from '../config';
import { canAccess, visibleMenu } from './roles';

const user = (role) => ({ id: 1, role });
const labels = (role) => visibleMenu(MENU, user(role)).flatMap((g) => g.items.map((i) => i.label));

describe('rol kontrolü', () => {
  test.each([
    ['yonetim', [], true], ['satis', [], false], ['teknik', [], false],
    ['satis', ['satis'], true], ['teknik', ['satis'], false],
    ['teknik', ['satis', 'teknik'], true], ['misafir', ['satis', 'teknik'], false],
  ])('%s, izin %j: %s', (role, roles, expected) => expect(canAccess(user(role), roles)).toBe(expected));

  test('oturum yoksa hiçbir yere erişilemez', () => {
    expect(canAccess(null, ['satis'])).toBe(false);
  });
});

describe('menü rollere göre süzülür', () => {
  test('satış: Veri Aktarımı ve Kullanıcılar görünmez; MYD ve Dekont / Fatura görünür', () => {
    expect(labels('satis')).toEqual(expect.arrayContaining(['MYD', 'Dekont / Fatura', 'Teklif Listesi']));
    expect(labels('satis')).not.toEqual(expect.arrayContaining(['Veri Aktarımı']));
    expect(labels('satis')).not.toContain('Kullanıcılar');
  });

  test('teknik: Veri Aktarımı görünür; MYD, Dekont / Fatura ve Kullanıcılar görünmez', () => {
    expect(labels('teknik')).toContain('Veri Aktarımı');
    for (const hidden of ['MYD', 'Dekont / Fatura', 'Kullanıcılar']) expect(labels('teknik')).not.toContain(hidden);
  });

  test('yönetim menünün tamamını görür', () => {
    const all = MENU.flatMap((g) => g.items.map((i) => i.label));
    expect(labels('yonetim')).toEqual(all);
  });

  test('içinde görünür bağlantı kalmayan grup menüden çıkar', () => {
    const menu = [{ title: 'Yönetim', items: [{ label: 'Kullanıcılar', roles: [] }] }, { title: 'Genel', items: [{ label: 'Panel' }] }];
    expect(visibleMenu(menu, user('satis')).map((g) => g.title)).toEqual(['Genel']);
  });
});
