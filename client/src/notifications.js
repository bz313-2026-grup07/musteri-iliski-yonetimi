// Bir bildirim kapatıldığında üst bardaki zil sayısının yenilenmesi için kullanılan olay.
export const NOTIFICATIONS_CHANGED = 'pracrm:notifications-changed';

export function announceNotificationsChanged() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
