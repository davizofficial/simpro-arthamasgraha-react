import Groq from 'groq-sdk';
import { fetchAiContextFromPrisma, getPrismaClient } from '../prisma.js';

export const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const FALLBACK_GROQ_MODEL = 'openai/gpt-oss-20b';

async function createCompletionWithFallback(groqClient, { model, messages, temperature = 0.3, max_tokens = 500 }) {
  try {
    const completion = await groqClient.chat.completions.create({ model, messages, temperature, max_tokens });
    return { completion, usedModel: model };
  } catch (err) {
    const isModelNotFound = err?.status === 404 || /model_not_found/i.test(err?.message || '');
    if (isModelNotFound && model !== FALLBACK_GROQ_MODEL) {
      const completion = await groqClient.chat.completions.create({
        model: FALLBACK_GROQ_MODEL,
        messages,
        temperature,
        max_tokens,
      });
      return { completion, usedModel: FALLBACK_GROQ_MODEL };
    }
    throw err;
  }
}

export function createGroqClient(apiKey = process.env.GROQ_API_KEY) {
  if (!apiKey) return null;
  return new Groq({ apiKey });
}

export function fetchAiContextFromSqlite(db, projectId = null) {
  const projects = projectId
    ? db
        .prepare(
          'SELECT id, project_code, name, location, client_name, budget, spent, progress, target_progress, status FROM projects WHERE id = ?'
        )
        .all(Number(projectId))
    : db
        .prepare(
          'SELECT id, project_code, name, location, client_name, budget, spent, progress, target_progress, status FROM projects ORDER BY id ASC LIMIT 15'
        )
        .all();

  const recentTransactions = projectId
    ? db
        .prepare(
          'SELECT project_name, category, description, amount, type, date FROM project_transactions WHERE project_id = ? ORDER BY id DESC LIMIT 10'
        )
        .all(Number(projectId))
    : db
        .prepare(
          'SELECT project_name, category, description, amount, type, date FROM project_transactions ORDER BY id DESC LIMIT 10'
        )
        .all();

  const pendingRequests = db
    .prepare(
      "SELECT project_name, material_name, quantity, material_unit, total_price FROM material_requests WHERE status = 'pending' LIMIT 10"
    )
    .all();

  const pendingSurveys = db
    .prepare("SELECT project_name, user_name, area_size, date FROM site_surveys WHERE status = 'pending' LIMIT 10")
    .all();

  return { projects, recentTransactions, pendingRequests, pendingSurveys };
}

export async function loadAiContext(db, projectId = null) {
  const prisma = getPrismaClient();
  if (prisma) {
    return fetchAiContextFromPrisma(prisma, projectId);
  }
  return fetchAiContextFromSqlite(db, projectId);
}

const SYSTEM_PROMPT = `Anda adalah Asisten AI SIMPRO CV. Arthamas Graha.
Jawablah dalam bahasa Indonesia yang sangat singkat, padat, dan langsung ke inti (maksimal 3-4 kalimat atau poin pendek) berdasarkan data konteks JSON.
Jangan mengarang angka jika data tidak tersedia.`;

export async function summarizeWithGroq({ context, groqClient = createGroqClient(), model = DEFAULT_GROQ_MODEL }) {
  if (!groqClient) {
    const err = new Error('GROQ_API_KEY belum dikonfigurasi pada server.');
    err.statusCode = 503;
    throw err;
  }

  const { completion, usedModel } = await createCompletionWithFallback(groqClient, {
    model,
    temperature: 0.3,
    max_tokens: 500,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Buatkan ringkasan eksekutif kondisi proyek, realisasi anggaran vs pengeluaran, serta rekomendasi prioritas tindakan berdasarkan data SIMPRO berikut:\n\n${JSON.stringify(context)}`,
      },
    ],
  });

  return {
    summary: completion.choices?.[0]?.message?.content?.trim() || 'Ringkasan tidak tersedia.',
    model: usedModel,
    generatedAt: new Date().toISOString(),
  };
}

export async function chatWithGroq({
  message,
  history = [],
  context,
  groqClient = createGroqClient(),
  model = DEFAULT_GROQ_MODEL,
}) {
  if (!groqClient) {
    const err = new Error('GROQ_API_KEY belum dikonfigurasi pada server.');
    err.statusCode = 503;
    throw err;
  }

  const sanitizedHistory = history.slice(-6).map((item) => ({
    role: item.role === 'assistant' ? 'assistant' : 'user',
    content: String(item.content || '').slice(0, 1000),
  }));

  const { completion, usedModel } = await createCompletionWithFallback(groqClient, {
    model,
    temperature: 0.4,
    max_tokens: 500,
    messages: [
      { role: 'system', content: `${SYSTEM_PROMPT}\n\nData Konteks SIMPRO:\n${JSON.stringify(context)}` },
      ...sanitizedHistory,
      { role: 'user', content: message },
    ],
  });

  return {
    reply: completion.choices?.[0]?.message?.content?.trim() || 'Maaf, saya belum dapat memproses pertanyaan tersebut.',
    model: usedModel,
    generatedAt: new Date().toISOString(),
  };
}
