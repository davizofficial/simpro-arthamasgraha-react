import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp, loginAs } from './helpers.js';

let app;

beforeAll(() => {
  ({ app } = buildApp());
});

describe('Manajemen Hak Akses Dinamis per Jabatan & Akun', () => {
  it('GET /api/roles mengembalikan daftar jabatan dan izin bagi Direktur/IT Admin', async () => {
    const ownerAgent = await loginAs(app, 'owner');
    const res = await ownerAgent.get('/api/roles');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.roles.length).toBeGreaterThanOrEqual(8);
    expect(res.body.data.permissions).toContain('dashboard.view');
  });

  it('menolak perubahan hak akses oleh peran selain Direktur dan IT Admin (403)', async () => {
    const pengawasAgent = await loginAs(app, 'pengawas');
    const res = await pengawasAgent.put('/api/roles/pengawas/permissions').send({
      permissions: ['dashboard.view', 'finance.view'],
    });
    expect(res.status).toBe(403);
  });

  it('Direktur dapat mengubah hak akses jabatan secara dinamis', async () => {
    const ownerAgent = await loginAs(app, 'owner');
    const updateRes = await ownerAgent.put('/api/roles/marketing/permissions').send({
      permissions: ['dashboard.view', 'clients.view', 'reports.view'],
    });
    expect(updateRes.status).toBe(200);

    const marketingAgent = await loginAs(app, 'marketing');
    const meRes = await marketingAgent.get('/api/auth/me');
    expect(meRes.body.user.permissions).toEqual(['dashboard.view', 'clients.view', 'reports.view']);
  });

  it('IT Admin dapat mengatur izin khusus per akun dan mereset kembali ke izin jabatan', async () => {
    const adminAgent = await loginAs(app, 'admin');
    const usersRes = await adminAgent.get('/api/users');
    const pengawasUser = usersRes.body.data.find((u) => u.role === 'pengawas');
    expect(pengawasUser).toBeDefined();

    // Beri izin khusus ke akun pengawas
    const customRes = await adminAgent.put(`/api/users/${pengawasUser.id}/permissions`).send({
      permissions: ['dashboard.view', 'finance.view'],
    });
    expect(customRes.status).toBe(200);
    expect(customRes.body.data.hasCustomPermissions).toBe(true);
    expect(customRes.body.data.permissions).toEqual(['dashboard.view', 'finance.view']);

    // Reset kembali ke izin jabatan
    const resetRes = await adminAgent.put(`/api/users/${pengawasUser.id}/permissions`).send({
      reset: true,
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.hasCustomPermissions).toBe(false);
    expect(resetRes.body.data.permissions).toContain('site-surveys.view');
  });
});
