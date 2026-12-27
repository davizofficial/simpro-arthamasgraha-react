import React, { useState } from 'react';
import { aiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const AiChatBubble = () => {
  const { can } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!can('dashboard.view')) {
    return null;
  }

  const suggestions = [
    'Ringkas kondisi proyek aktif',
    ...(can('finance.view') ? ['Proyek paling boros anggaran?'] : []),
    ...(can('material_requests.view') || can('materials.view') ? ['Material stok menipis?'] : []),
    ...(can('site-surveys.approve') || can('site-surveys.view') ? ['Survei menunggu validasi?'] : []),
  ];

  const sendMessage = async (text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextHistory);
    setQuestion('');
    setLoading(true);
    setError('');

    try {
      const res = await aiService.chat(trimmed, null, messages);
      if (res.success) {
        setMessages([...nextHistory, { role: 'assistant', content: res.data.reply }]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(question);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Asisten AI SIMPRO"
          className="w-[calc(100vw-2.5rem)] sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden motion-page"
        >
          <div className="flex items-center justify-between bg-blue-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-xs font-extrabold">
                AI
              </span>
              <div>
                <p className="text-xs font-bold leading-tight">Asisten AI SIMPRO</p>
                <p className="text-[11px] text-blue-100">Asisten proyek & operasional</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup Asisten AI"
              className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 hover:text-white transition-colors"
            >
              <i className="fa-solid fa-xmark text-sm"></i>
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto bg-slate-50 p-3.5 space-y-2.5">
            {messages.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 leading-relaxed">
                Halo! Pilih salah satu saran pertanyaan di bawah atau ketik pertanyaan singkat mengenai proyek Anda.
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'ml-auto max-w-[85%] bg-blue-900 text-white'
                      : 'mr-auto max-w-[90%] border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  {m.content}
                </div>
              ))
            )}
            {loading && (
              <div className="mr-auto max-w-[75%] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-400">
                Sedang menganalisis...
              </div>
            )}
          </div>

          {error && (
            <div className="border-t border-rose-100 bg-rose-50 px-3.5 py-2 text-[11px] font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="border-t border-slate-100 bg-white px-3 pt-2.5 pb-1.5">
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={loading}
                  onClick={() => sendMessage(item)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-900 disabled:opacity-50 transition-colors"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 bg-white px-3 pb-3 pt-1.5">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tanya singkat tentang proyek..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 btn-press"
            >
              Kirim
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Buka Asisten AI SIMPRO"
        className="inline-flex items-center gap-2 rounded-full bg-blue-900 px-4 py-3 text-xs font-bold text-white shadow-lg hover:bg-blue-800 btn-press"
      >
        <i className={`fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-wand-magic-sparkles'} text-sm`}></i>
        <span>Asisten AI</span>
      </button>
    </div>
  );
};
