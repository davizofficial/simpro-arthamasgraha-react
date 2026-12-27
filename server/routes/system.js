import { checkPrismaHealth } from '../prisma.js';

export default function registerSystem(app, { db, logActivity, pushNotification, getUserPermissions }) {
  app.get('/api/health', async (_req, res) => {
    let database = { enabled: false, status: 'sqlite-fallback' };
    try {
      database = await checkPrismaHealth();
    } catch (err) {
      database = { enabled: true, status: 'error', message: err.message };
    }
    res.json({
      status: 'ok',
      database,
      timestamp: new Date(),
    });
  });

  app.get('/api/settings', async (_req, res) => {
    try {
      const rows = await db.prepare('SELECT key, value FROM system_settings').all();
      const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
      res.json({ success: true, data: settings });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/settings', async (req, res) => {
    try {
      const upsert = db.prepare('INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)');
      if (db.isPostgres) {
        for (const [key, val] of Object.entries(req.body)) {
          await upsert.run(key, String(val));
        }
      } else {
        const updateMany = db.transaction((data) => {
          for (const [key, val] of Object.entries(data)) {
            upsert.run(key, String(val));
          }
        });
        updateMany(req.body);
      }
      await logActivity('Owner', 'Memperbarui profil & pengaturan CV. Arthamas Graha', req.body.company_name || 'Pengaturan');
      res.json({ success: true, message: 'Pengaturan sistem berhasil disimpan!' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });
}
