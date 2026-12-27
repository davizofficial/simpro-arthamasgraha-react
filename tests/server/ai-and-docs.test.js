import Database from 'better-sqlite3';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.js';
import { seedDatabase } from '../../server/seed.js';
import { loginAs } from './helpers.js';

let app;

const mockGroq = {
  chat: {
    completions: {
      create: vi.fn(async ({ messages }) => {
        const last = messages[messages.length - 1]?.content || '';
        return {
          choices: [
            {
              message: {
                content: last.includes('ringkasan eksekutif')
                  ? 'Ringkasan AI: Portofolio proyek dalam kondisi terkendali.'
                  : `Jawaban AI untuk: ${last}`,
              },
            },
          ],
        };
      }),
    },
  },
};

beforeAll(() => {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  seedDatabase(db);
  app = createApp(db, { aiClient: mockGroq });
});

describe('Swagger OpenAPI & Health Check', () => {
  it('GET /api/health mengembalikan status ok dan info database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBeDefined();
  });

  it('GET /api-docs.json mengembalikan spesifikasi OpenAPI 3.0.3', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/ai/summarize']).toBeDefined();
    expect(res.body.paths['/ai/chat']).toBeDefined();
  });

  it('GET /api-docs mengembalikan halaman HTML Swagger UI', async () => {
    const res = await request(app).get('/api-docs');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain('/api-docs.json');
  });
});

describe('Integrasi Groq AI Endpoints', () => {
  it('menolak akses /api/ai/summarize dan /api/ai/chat tanpa login', async () => {
    const a = await request(app).post('/api/ai/summarize').send({});
    const b = await request(app).post('/api/ai/chat').send({ message: 'Bagaimana progres?' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
  });

  it('menolak /api/ai/chat dengan pesan kosong atau terlalu pendek (Zod validation)', async () => {
    const agent = await loginAs(app, 'owner');
    const res = await agent.post('/api/ai/chat').send({ message: 'a' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/ai/summarize menghasilkan ringkasan eksekutif dari konteks SIMPRO', async () => {
    const agent = await loginAs(app, 'owner');
    const res = await agent.post('/api/ai/summarize').send({ project_id: 1 });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary).toContain('Ringkasan AI');
    expect(res.body.data.model).toBeTruthy();
  });

  it('POST /api/ai/chat menjawab pertanyaan pengguna dengan konteks proyek', async () => {
    const agent = await loginAs(app, 'owner');
    const res = await agent.post('/api/ai/chat').send({ message: 'Bagaimana status anggaran proyek?' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reply).toContain('Bagaimana status anggaran proyek?');
  });
});
