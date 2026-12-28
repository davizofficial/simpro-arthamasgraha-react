import React, { useState, useEffect } from 'react';
import { userService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { TableSkeleton } from '../components/common/SkeletonLoader';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Modal } from '../components/common/Modal';
import { Can } from '../components/common/Can';

const PERMISSION_GROUPS = [
  {
    module: 'Dashboard',
    items: [{ key: 'dashboard.view', label: 'Lihat Ringkasan Dashboard' }],
  },
  {
    module: 'Klien & Vendor',
    items: [
      { key: 'clients.view', label: 'Lihat Data Klien' },
      { key: 'clients.create', label: 'Tambah Klien' },
      { key: 'clients.edit', label: 'Ubah Data Klien' },
      { key: 'clients.delete', label: 'Hapus Klien' },
    ],
  },
  {
    module: 'Proyek & Progres',
    items: [
      { key: 'projects.view', label: 'Lihat Daftar Proyek' },
      { key: 'projects.create', label: 'Buat Proyek Baru' },
      { key: 'projects.edit', label: 'Ubah Proyek' },
      { key: 'projects.delete', label: 'Hapus Proyek' },
      { key: 'progress.view', label: 'Lihat Laporan Progres' },
      { key: 'progress.create', label: 'Catat Progres Lapangan' },
    ],
  },
  {
    module: 'Survei Lokasi',
    items: [
      { key: 'site-surveys.view', label: 'Lihat Pengajuan Survei' },
      { key: 'site-surveys.create', label: 'Buat Pengajuan Survei' },
      { key: 'site-surveys.approve', label: 'Validasi / Setujui Survei' },
    ],
  },
  {
    module: 'Gudang & Material',
    items: [
      { key: 'materials.view', label: 'Lihat Stok Gudang' },
      { key: 'materials.create', label: 'Tambah Barang Gudang' },
      { key: 'materials.edit', label: 'Ubah Stok Gudang' },
      { key: 'material_requests.view', label: 'Lihat Pengajuan Material' },
      { key: 'material_requests.create', label: 'Buat Pengajuan Material' },
      { key: 'material_requests.edit', label: 'Ubah Status Pengajuan' },
      { key: 'material_requests.approve', label: 'Setujui / Tolak Material' },
    ],
  },
  {
    module: 'Alat Berat & Aset',
    items: [
      { key: 'equipments.view', label: 'Lihat Alat Berat' },
      { key: 'equipments.create', label: 'Tambah Alat Berat' },
      { key: 'equipments.edit', label: 'Pinjam / Kembalikan Alat' },
    ],
  },
  {
    module: 'Keuangan, Dokumen & Laporan',
    items: [
      { key: 'finance.view', label: 'Lihat Keuangan Proyek' },
      { key: 'finance.create', label: 'Catat Pemasukan / Pengeluaran' },
      { key: 'documents.view', label: 'Lihat Dokumen Proyek' },
      { key: 'documents.create', label: 'Unggah Dokumen' },
      { key: 'reports.view', label: 'Lihat & Unduh Laporan' },
    ],
  },
  {
    module: 'Pengguna & Pengaturan',
    items: [
      { key: 'users.view', label: 'Lihat Daftar Pengguna' },
      { key: 'users.create', label: 'Tambah Akun Karyawan' },
      { key: 'users.edit', label: 'Kelola Status & Hak Akses' },
      { key: 'settings.view', label: 'Lihat Pengaturan Sistem' },
      { key: 'settings.edit', label: 'Ubah Pengaturan Sistem' },
    ],
  },
];

export const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const canManageRbac = ['owner', 'admin'].includes(currentUser?.role);

  const [activeTab, setActiveTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [selectedRoleName, setSelectedRoleName] = useState('pengawas');
  const [roleDraftPerms, setRoleDraftPerms] = useState([]);
  const [savingRolePerms, setSavingRolePerms] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [userPermTarget, setUserPermTarget] = useState(null);
  const [userDraftPerms, setUserDraftPerms] = useState([]);
  const [savingUserPerms, setSavingUserPerms] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'pengawas',
    roleLabel: 'Pengawas Lapangan',
  });
  const [formErrors, setFormErrors] = useState({});

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, rolesRes] = await Promise.all([userService.getAll(), userService.getRoles()]);
      if (usersRes.success) setUsers(usersRes.data || []);
      if (rolesRes.success) {
        const fetchedRoles = rolesRes.data?.roles || [];
        setRoles(fetchedRoles);
        const current = fetchedRoles.find((r) => r.name === selectedRoleName) || fetchedRoles[0];
        if (current) {
          setSelectedRoleName(current.name);
          setRoleDraftPerms(current.permissions || []);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectRole = (roleName) => {
    setSelectedRoleName(roleName);
    const found = roles.find((r) => r.name === roleName);
    setRoleDraftPerms(found?.permissions || []);
  };

  const toggleRolePerm = (permKey) => {
    setRoleDraftPerms((prev) => (prev.includes(permKey) ? prev.filter((p) => p !== permKey) : [...prev, permKey]));
  };

  const handleSaveRolePerms = async () => {
    setSavingRolePerms(true);
    setFeedback(null);
    try {
      const res = await userService.updateRolePermissions(selectedRoleName, roleDraftPerms);
      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
        await loadData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSavingRolePerms(false);
    }
  };

  const openUserPermModal = (targetUser) => {
    setUserPermTarget(targetUser);
    setUserDraftPerms(targetUser.permissions || []);
  };

  const toggleUserPerm = (permKey) => {
    setUserDraftPerms((prev) => (prev.includes(permKey) ? prev.filter((p) => p !== permKey) : [...prev, permKey]));
  };

  const handleSaveUserPerms = async (reset = false) => {
    if (!userPermTarget) return;
    setSavingUserPerms(true);
    setFeedback(null);
    try {
      const res = await userService.updateUserPermissions(userPermTarget.id, reset ? [] : userDraftPerms, reset);
      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
        setUserPermTarget(null);
        await loadData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSavingUserPerms(false);
    }
  };

  const rolesCatalog =
    roles.length > 0
      ? roles.map((r) => ({ key: r.name, label: r.label }))
      : [
          { key: 'owner', label: 'Direktur Utama' },
          { key: 'admin', label: 'IT Admin' },
          { key: 'administrasi', label: 'Administrasi & Legal' },
          { key: 'konsultan', label: 'Konsultan Pengawas' },
          { key: 'pengawas', label: 'Pengawas Lapangan' },
          { key: 'logistik', label: 'Logistik & Gudang' },
          { key: 'keuangan', label: 'Keuangan & Akuntansi' },
          { key: 'marketing', label: 'Marketing & Klien' },
        ];

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Nama lengkap wajib diisi';
    if (!formData.email.trim()) errs.email = 'Alamat email wajib diisi';
    if (formData.password.length < 8 || !/[A-Za-z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      errs.password = 'Kata sandi minimal 8 karakter dan memuat huruf serta angka';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const matched = rolesCatalog.find((r) => r.key === formData.role);
      const res = await userService.create({
        ...formData,
        roleLabel: matched ? matched.label : formData.role,
      });
      if (res.success) {
        setFeedback({ type: 'success', message: 'Akun karyawan baru berhasil ditambahkan.' });
        setIsModalOpen(false);
        setFormData({
          name: '',
          username: '',
          email: '',
          password: '',
          role: 'pengawas',
          roleLabel: 'Pengawas Lapangan',
        });
        loadData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      const res = await userService.toggleStatus(user.id);
      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
        loadData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Kelola Pengguna & Hak Akses
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Atur akun karyawan serta menu yang boleh dibuka oleh setiap jabatan atau masing-masing akun.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                activeTab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Akun Karyawan
            </button>
            {canManageRbac && (
              <button
                type="button"
                onClick={() => setActiveTab('roles')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                  activeTab === 'roles' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hak Akses per Jabatan
              </button>
            )}
          </div>

          {activeTab === 'users' && (
            <Can permission="users.create">
              <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center px-4 py-2 bg-blue-900 text-white rounded-xl text-xs font-semibold hover:bg-blue-800 transition cursor-pointer btn-press"
              >
                <i className="fa-solid fa-user-plus mr-2 text-xs"></i> Tambah Karyawan
              </button>
            </Can>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium animate-fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : error ? (
        <ErrorMessage message={error} onRetry={loadData} title="Gagal Memuat Data Pengguna" />
      ) : activeTab === 'users' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                <tr>
                  <th className="px-5 py-3.5">Nama Karyawan</th>
                  <th className="px-5 py-3.5">Jabatan</th>
                  <th className="px-5 py-3.5">Pengaturan Izin</th>
                  <th className="px-5 py-3.5">Status Akun</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isActive = u.status === 'Aktif';
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-lg bg-slate-800 text-white font-semibold flex items-center justify-center text-xs shrink-0">
                            {u.avatar}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{u.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {u.username} • {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-800">{u.roleLabel}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs text-slate-600">
                          {u.hasCustomPermissions ? 'Izin Khusus Akun' : 'Ikuti Jabatan'} ({u.permissions?.length || 0} menu)
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {canManageRbac && (
                            <button
                              type="button"
                              onClick={() => openUserPermModal(u)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 transition cursor-pointer"
                            >
                              Atur Izin
                            </button>
                          )}
                          <Can permission="users.edit">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleToggleStatus(u)}
                              className={`px-3 py-1.5 rounded-lg border font-medium transition cursor-pointer disabled:opacity-40 ${
                                isActive
                                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-1.5 h-fit">
            <h3 className="text-sm font-semibold text-slate-900 px-2 pb-2 border-b border-slate-100">
              Pilih Jabatan
            </h3>
            {roles.map((r) => (
              <button
                key={r.name}
                type="button"
                onClick={() => handleSelectRole(r.name)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-xs transition ${
                  selectedRoleName === r.name
                    ? 'bg-blue-900 text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <span>{r.label}</span>
                <span className={selectedRoleName === r.name ? 'text-blue-100' : 'text-slate-400'}>
                  {r.permissions?.length || 0} izin
                </span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Hak Akses: {roles.find((r) => r.name === selectedRoleName)?.label || selectedRoleName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Centang fitur atau menu yang boleh diakses oleh jabatan ini.
                </p>
              </div>
              <button
                type="button"
                disabled={savingRolePerms}
                onClick={handleSaveRolePerms}
                className="px-4 py-2 rounded-xl bg-blue-900 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 btn-press"
              >
                {savingRolePerms ? 'Menyimpan...' : 'Simpan Hak Akses Jabatan'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PERMISSION_GROUPS.map((group) => (
                <div key={group.module} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
                    {group.module}
                  </p>
                  <div className="space-y-1.5">
                    {group.items.map((item) => (
                      <label key={item.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={roleDraftPerms.includes(item.key)}
                          onChange={() => toggleRolePerm(item.key)}
                          className="rounded border-slate-300 text-blue-900 focus:ring-blue-600"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(userPermTarget)}
        onClose={() => setUserPermTarget(null)}
        title={`Atur Izin Akun: ${userPermTarget?.name || ''}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Jabatan saat ini: <strong className="text-slate-900">{userPermTarget?.roleLabel}</strong>. Anda dapat
            mengatur izin khusus untuk akun ini atau mengembalikannya agar mengikuti pengaturan jabatan.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
            {PERMISSION_GROUPS.map((group) => (
              <div key={group.module} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900 border-b border-slate-100 pb-1">{group.module}</p>
                {group.items.map((item) => (
                  <label key={item.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userDraftPerms.includes(item.key)}
                      onChange={() => toggleUserPerm(item.key)}
                      className="rounded border-slate-300 text-blue-900 focus:ring-blue-600"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={savingUserPerms}
              onClick={() => handleSaveUserPerms(true)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Ikuti Izin Jabatan
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUserPermTarget(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingUserPerms}
                onClick={() => handleSaveUserPerms(false)}
                className="px-4 py-2 rounded-xl bg-blue-900 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
              >
                {savingUserPerms ? 'Menyimpan...' : 'Simpan Izin Khusus'}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Tambah Akun Karyawan Baru" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="user-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              id="user-name"
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Contoh: Agus Setiawan"
              className={`w-full rounded-lg border px-3 py-2 text-xs ${
                formErrors.name ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.name && <p className="text-[11px] text-rose-600 mt-1">{formErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="user-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Email
            </label>
            <input
              id="user-email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="nama@arthamasgraha.com"
              className={`w-full rounded-lg border px-3 py-2 text-xs ${
                formErrors.email ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.email && <p className="text-[11px] text-rose-600 mt-1">{formErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="user-role" className="block text-xs font-semibold text-slate-700 mb-1">
              Jabatan
            </label>
            <select
              id="user-role"
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
            >
              {rolesCatalog.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="user-password" className="block text-xs font-semibold text-slate-700 mb-1">
              Kata Sandi Awal
            </label>
            <input
              id="user-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Minimal 8 karakter (huruf dan angka)"
              className={`w-full rounded-lg border px-3 py-2 text-xs ${
                formErrors.password ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200'
              }`}
            />
            {formErrors.password && <p className="text-[11px] text-rose-600 mt-1">{formErrors.password}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-900 text-white text-xs font-semibold rounded-xl hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default UsersPage;
