import { ROLES } from '../constants';

/** Yönetim her yere girer; diğer roller yalnızca listede adı geçen yerlere. */
export function canAccess(user, roles = []) {
  return Boolean(user) && (user.role === ROLES.ADMIN || roles.includes(user.role));
}

/** Menüden kullanıcının rolünün göremeyeceği bağlantıları ve boş kalan grupları çıkarır. */
export function visibleMenu(menu, user) {
  return menu
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.roles || canAccess(user, item.roles)) }))
    .filter((group) => group.items.length > 0);
}
