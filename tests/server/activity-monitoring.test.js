import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildApp, loginAs } from './helpers.js';

let app;

beforeAll(() => {
  ({ app } = buildApp());
});

describe('Monitoring Aktivitas Akun & Staf (End-to-End)', () => {
  it('mencatat sesi gagal masuk, login berhasil, operasi fitur lintas modul, hingga logout di activity_logs dan dashboard', async () => {
    // 0. Percobaan login gagal
    const failRes = await request(app).post('/api/auth/login').send({ username: 'owner', password: 'salah-password' });
    expect(failRes.status).toBe(401);

    // 1. Login sebagai owner
    const ownerAgent = await loginAs(app, 'owner');

    // 2. Operasi Klien
    const clientRes = await ownerAgent.post('/api/clients').send({
      name: 'PT Uji Aktivitas Nusantara',
      company: 'PT Uji Aktivitas Nusantara',
      category: 'Swasta',
      contact_person: 'Andi Pratama',
      phone: '081234567890',
    });
    expect(clientRes.status).toBe(201);

    // 3. Operasi Proyek
    const projRes = await ownerAgent.post('/api/projects').send({
      name: 'Proyek Uji Monitoring',
      location: 'Bandar Lampung',
      client_name: 'PT Uji Aktivitas Nusantara',
      budget: 500000000,
      start_date: '2026-05-01',
      end_date: '2026-10-01',
    });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.id;

    // 4. Operasi Keuangan
    const finRes = await ownerAgent.post('/api/finance/transactions').send({
      project_id: projectId,
      category: 'material',
      description: 'Pembelian material uji monitoring',
      amount: 15000000,
      type: 'expense',
    });
    expect(finRes.status).toBe(201);

    // 5. Operasi Pengajuan & Validasi Material
    const matReqRes = await ownerAgent.post('/api/material-requests').send({
      project_id: projectId,
      material_id: 1,
      quantity: 10,
      notes: 'Kebutuhan cor uji',
    });
    expect(matReqRes.status).toBe(201);

    const valRes = await ownerAgent.patch(`/api/material-requests/${matReqRes.body.data.id}/status`).send({
      status: 'approved',
    });
    expect(valRes.status).toBe(200);

    // 6. Logout
    const logoutRes = await ownerAgent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    // 7. Login ulang untuk memeriksa Dashboard & Activity Logs
    const checkAgent = await loginAs(app, 'owner');
    const dashRes = await checkAgent.get('/api/dashboard');
    expect(dashRes.status).toBe(200);

    const actions = dashRes.body.data.recentActivities.map((a) => a.action);
    expect(actions.some((a) => /gagal masuk/i.test(a))).toBe(true);
    expect(actions.some((a) => /berhasil masuk|login/i.test(a))).toBe(true);
    expect(actions.some((a) => /keluar|logout/i.test(a))).toBe(true);
    expect(actions.some((a) => /klien/i.test(a))).toBe(true);
    expect(actions.some((a) => /proyek/i.test(a))).toBe(true);
    expect(actions.some((a) => /transaksi|pengeluaran|pemasukan/i.test(a))).toBe(true);
    expect(actions.some((a) => /material/i.test(a))).toBe(true);

    const logsRes = await checkAgent.get('/api/activity-logs');
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(7);
  });
});
