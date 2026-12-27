import rateLimit from 'express-rate-limit';
import { chatWithGroq, loadAiContext, summarizeWithGroq } from '../services/groqAi.js';

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Terlalu banyak permintaan AI. Silakan coba beberapa saat lagi.' },
});

export default function registerAi(app, { db, logActivity, aiClient = undefined }) {
  app.post('/api/ai/summarize', aiLimiter, async (req, res) => {
    try {
      const { project_id } = req.body || {};
      const context = await loadAiContext(db, project_id || null);
      const result = await summarizeWithGroq({
        context,
        ...(aiClient !== undefined ? { groqClient: aiClient } : {}),
      });
      logActivity('Asisten AI', 'Membuat ringkasan eksekutif AI proyek', project_id ? `Proyek #${project_id}` : 'Portofolio');
      res.json({ success: true, data: result });
    } catch (err) {
      const status = err.statusCode || 500;
      res.status(status).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/chat', aiLimiter, async (req, res) => {
    try {
      const { message, project_id, history } = req.body || {};
      const context = await loadAiContext(db, project_id || null);
      const result = await chatWithGroq({
        message,
        history,
        context,
        ...(aiClient !== undefined ? { groqClient: aiClient } : {}),
      });
      res.json({ success: true, data: result });
    } catch (err) {
      const status = err.statusCode || 500;
      res.status(status).json({ success: false, error: err.message });
    }
  });
}
