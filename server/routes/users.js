import bcrypt from 'bcryptjs';
import { BCRYPT_ROUNDS } from '../config.js';

const canManageRbac = (user) => ['owner', 'admin'].includes(user?.role);

export default function registerUsers(app, { db, logActivity, pushNotification: _pushNotification, getUserPermissions }) {
  app.get('/api/users', async (req, res) => {
    try {
      const users = await db
        .prepare(
          'SELECT id, name, username, email, role, role_label as roleLabel, avatar, status FROM users ORDER BY id ASC'
        )
        .all();

      const usersWithPerms = await Promise.all(
        users.map(async (u) => {
          let customCount = 0;
          try {
            const row = await db
              .prepare('SELECT count(*) as c FROM user_has_permissions WHERE user_id = ?')
              .get(u.id);
            customCount = row?.c ?? 0;
          } catch {
            customCount = 0;
          }
          return {
            ...u,
            hasCustomPermissions: customCount > 0,
            permissions: await getUserPermissions(u.role, u.id),
          };
        })
      );
      res.json({ success: true, data: usersWithPerms });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get('/api/roles', async (_req, res) => {
    try {
      const roles = await db.prepare('SELECT id, name, label FROM roles ORDER BY id ASC').all();
      const allPerms = await db.prepare('SELECT id, name FROM permissions ORDER BY id ASC').all();

      const rolesWithPerms = await Promise.all(
        roles.map(async (r) => ({
          ...r,
          permissions: await getUserPermissions(r.name),
        }))
      );

      res.json({
        success: true,
        data: {
          roles: rolesWithPerms,
          permissions: allPerms.map((p) => p.name),
        },
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/roles/:roleName/permissions', async (req, res) => {
    if (!canManageRbac(req.user)) {
      return res.status(403).json({
        success: false,
        error: 'Hanya Direktur atau IT Admin yang dapat mengubah hak akses jabatan.',
      });
    }

    const { roleName } = req.params;
    const { permissions = [] } = req.body;
    try {
      const role = await db.prepare('SELECT id, name, label FROM roles WHERE name = ?').get(roleName);
      if (!role) return res.status(404).json({ success: false, error: 'Jabatan tidak ditemukan' });

      const allPerms = await db.prepare('SELECT id, name FROM permissions').all();
      const permByName = Object.fromEntries(allPerms.map((p) => [p.name, p.id]));

      await db.prepare('DELETE FROM role_has_permissions WHERE role_id = ?').run(role.id);
      for (const pName of permissions) {
        const permId = permByName[pName];
        if (permId) {
          await db
            .prepare('INSERT INTO role_has_permissions (role_id, permission_id) VALUES (?, ?)')
            .run(role.id, permId);
        }
      }

      await logActivity(
        req.user?.name || 'IT Admin',
        `Memperbarui hak akses jabatan ${role.label}`,
        `${permissions.length} izin aktif`
      );
      res.json({
        success: true,
        message: `Hak akses jabatan ${role.label} berhasil disimpan.`,
        data: { role: role.name, permissions },
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/users/:id/permissions', async (req, res) => {
    if (!canManageRbac(req.user)) {
      return res.status(403).json({
        success: false,
        error: 'Hanya Direktur atau IT Admin yang dapat mengatur hak akses akun.',
      });
    }

    const { id } = req.params;
    const { permissions = [], reset = false } = req.body;
    try {
      const user = await db.prepare('SELECT id, name, role, role_label FROM users WHERE id = ?').get(id);
      if (!user) return res.status(404).json({ success: false, error: 'Akun karyawan tidak ditemukan' });

      await db.prepare('DELETE FROM user_has_permissions WHERE user_id = ?').run(user.id);

      if (!reset && Array.isArray(permissions) && permissions.length > 0) {
        const allPerms = await db.prepare('SELECT id, name FROM permissions').all();
        const permByName = Object.fromEntries(allPerms.map((p) => [p.name, p.id]));
        for (const pName of permissions) {
          const permId = permByName[pName];
          if (permId) {
            await db
              .prepare('INSERT INTO user_has_permissions (user_id, permission_id) VALUES (?, ?)')
              .run(user.id, permId);
          }
        }
      }

      const effective = await getUserPermissions(user.role, user.id);
      await logActivity(
        req.user?.name || 'IT Admin',
        reset
          ? `Mengembalikan hak akses akun ${user.name} ke bawaan jabatan`
          : `Mengatur hak akses khusus akun ${user.name}`,
        `${effective.length} izin aktif`
      );

      res.json({
        success: true,
        message: reset
          ? `Hak akses ${user.name} dikembalikan mengikuti jabatan (${user.role_label}).`
          : `Hak akses khusus ${user.name} berhasil disimpan.`,
        data: { id: user.id, hasCustomPermissions: !reset && permissions.length > 0, permissions: effective },
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/users', async (req, res) => {
    const { name, username, email, role, roleLabel, password } = req.body;
    if (!name || !email || !role || !password) {
      return res.status(400).json({ success: false, error: 'Nama, email, jabatan, dan kata sandi wajib diisi' });
    }
    try {
      const roleRow = await db.prepare('SELECT label FROM roles WHERE name = ?').get(role);
      if (!roleRow) return res.status(400).json({ success: false, error: 'Jabatan tidak dikenal' });
      const duplicate = await db
        .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
        .get(username || email.split('@')[0], email);
      if (duplicate) return res.status(409).json({ success: false, error: 'Username atau email sudah terdaftar' });
      const avatar = name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      const uname = username || email.split('@')[0];
      const stmt = db.prepare(`
        INSERT INTO users (name, username, email, password, role, role_label, avatar, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'Aktif')
      `);
      const info = await stmt.run(
        name,
        uname,
        email,
        bcrypt.hashSync(password, BCRYPT_ROUNDS),
        role,
        roleLabel || roleRow.label || role.toUpperCase(),
        avatar
      );
      await logActivity('IT Admin', 'Mendaftarkan akun karyawan baru', name);
      res.status(201).json({
        success: true,
        message: 'Akun karyawan baru berhasil didaftarkan.',
        data: { id: info.lastInsertRowid, name, username: uname, email, role, roleLabel, avatar, status: 'Aktif' },
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.patch('/api/users/:id/status', async (req, res) => {
    const { id } = req.params;
    try {
      const user = await db.prepare('SELECT id, name, status FROM users WHERE id = ?').get(id);
      if (!user) return res.status(404).json({ success: false, error: 'Akun tidak ditemukan' });
      if (req.user && Number(req.user.id) === Number(user.id)) {
        return res.status(400).json({ success: false, error: 'Anda tidak dapat menonaktifkan akun Anda sendiri' });
      }

      const newStatus = user.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
      await db.prepare('UPDATE users SET status = ? WHERE id = ?').run(newStatus, id);
      await logActivity('IT Admin', `Mengubah status akun ${user.name} menjadi ${newStatus}`, `ID #${id}`);

      res.json({ success: true, message: `Status akun berhasil diubah menjadi ${newStatus}`, status: newStatus });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });
}
