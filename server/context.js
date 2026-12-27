import { AsyncLocalStorage } from 'async_hooks';

export const requestContext = new AsyncLocalStorage();

export const currentUser = () => requestContext.getStore()?.user ?? null;

export function createActivityHelpers(db) {
  const logActivity = async (fallbackUser, action, target) => {
    try {
      const actor = currentUser()?.name || fallbackUser || 'Sistem';
      await db.prepare('INSERT INTO activity_logs (user, action, target) VALUES (?, ?, ?)').run(actor, action, target ?? '');
    } catch (err) {
      console.error('[SIMPRO] Gagal mencatat aktivitas:', err.message);
    }
  };

  const pushNotification = async (judul, pesan, tipe = 'info') => {
    try {
      await db.prepare('INSERT INTO notifications (judul, pesan, tipe) VALUES (?, ?, ?)').run(judul, pesan, tipe);
    } catch (err) {
      console.error('[SIMPRO] Gagal membuat notifikasi:', err.message);
    }
  };

  const getUserPermissions = async (roleName) => {
    const role = await db.prepare('SELECT id FROM roles WHERE name = ?').get(roleName);
    if (!role) return [];
    const rows = await db
      .prepare(
        `SELECT p.name FROM permissions p
         JOIN role_has_permissions rhp ON p.id = rhp.permission_id
         WHERE rhp.role_id = ?`
      )
      .all(role.id);
    return rows.map((r) => r.name);
  };

  return { logActivity, pushNotification, getUserPermissions };
}
