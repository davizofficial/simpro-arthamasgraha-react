import React, { useState, useEffect } from 'react';
import { materialRequestService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { TableSkeleton } from '../components/common/SkeletonLoader';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { formatRupiah } from '../utils/formatters';

export const MaterialApprovalsPage = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [processingId, setProcessingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await materialRequestService.getAll({
        status: statusFilter === 'semua' ? undefined : statusFilter,
      });
      if (res.success) setRequests(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleDecision = async (reqItem, nextStatus) => {
    setProcessingId(reqItem.id);
    setFeedback(null);
    try {
      const res = await materialRequestService.updateStatus(reqItem.id, {
        status: nextStatus,
        approved_by: user?.name || 'Direktur Utama',
      });
      if (res.success) {
        setFeedback({
          type: 'success',
          text:
            nextStatus === 'approved'
              ? `Pengajuan "${reqItem.material_name}" disetujui dan stok gudang otomatis diperbarui.`
              : `Pengajuan "${reqItem.material_name}" ditolak.`,
        });
        await loadData();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setProcessingId(null);
    }
  };

  const statusBadge = (status) => {
    if (status === 'approved') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (status === 'rejected') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  const statusLabel = (status) => {
    if (status === 'approved') return 'Disetujui';
    if (status === 'rejected') return 'Ditolak';
    return 'Menunggu Validasi';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Validasi Material
          </h2>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Tinjau, setujui, atau tolak pengajuan kebutuhan material proyek sebelum pencairan dan pemotongan stok gudang.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'pending', label: 'Menunggu Validasi' },
            { id: 'approved', label: 'Disetujui' },
            { id: 'rejected', label: 'Ditolak' },
            { id: 'semua', label: 'Semua' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition btn-press ${
                statusFilter === tab.id
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium animate-fade-in-up ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {error && <ErrorMessage message={error} onRetry={loadData} title="Gagal Memuat Validasi Material" />}

      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <i className="fa-solid fa-circle-check text-3xl text-emerald-500 mb-2 block"></i>
          <p className="text-sm font-bold text-slate-700">Tidak ada pengajuan material pada filter ini.</p>
          <p className="text-xs text-slate-500 mt-1">Semua antrean validasi pengajuan material sudah bersih.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Proyek</th>
                  <th className="px-4 py-3.5">Material & Jumlah</th>
                  <th className="px-4 py-3.5">Estimasi Biaya</th>
                  <th className="px-4 py-3.5">Pemohon & Catatan</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900">{item.project_name}</p>
                      <p className="text-xs text-slate-500">{item.date}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-800">{item.material_name}</p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} {item.material_unit}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-slate-900">{formatRupiah(item.total_price)}</td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-semibold text-slate-800">{item.requested_by}</p>
                      {item.notes && <p className="text-xs text-slate-500 mt-0.5">{item.notes}</p>}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusBadge(
                          item.status
                        )}`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {item.status === 'pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleDecision(item, 'approved')}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 btn-press"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleDecision(item, 'rejected')}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 btn-press"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {item.approved_by ? `Oleh ${item.approved_by}` : 'Selesai'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaterialApprovalsPage;
