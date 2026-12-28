/* global console, process */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 10;

async function main() {
  console.log('[SIMPRO Prisma Seed] Memulai seeding data demo lengkap ke PostgreSQL (Neon)...');

  const settings = [
    { key: 'company_name', value: 'CV. Arthamas Graha' },
    { key: 'company_tagline', value: 'Sistem Informasi Manajemen Proyek Konstruksi & Pengawasan' },
    { key: 'address', value: 'Jl. ZA. Pagar Alam No. 42, Rajabasa, Bandar Lampung' },
    { key: 'phone', value: '(0721) 781290' },
    { key: 'email', value: 'kontak@arthamasgraha.com' },
    { key: 'google_drive_connected', value: 'true' },
  ];

  for (const s of settings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    });
  }

  const roles = [
    { name: 'owner', label: 'Direktur Utama' },
    { name: 'admin', label: 'IT Admin' },
    { name: 'administrasi', label: 'Administrasi & Legal' },
    { name: 'konsultan', label: 'Konsultan Pengawas' },
    { name: 'pengawas', label: 'Pengawas Lapangan' },
    { name: 'logistik', label: 'Logistik & Gudang' },
    { name: 'marketing', label: 'Marketing & Klien' },
    { name: 'keuangan', label: 'Keuangan & Akuntansi' },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: { label: r.label },
      create: r,
    });
  }

  const permissions = [
    'dashboard.view',
    'clients.view',
    'clients.create',
    'clients.edit',
    'clients.delete',
    'projects.view',
    'projects.create',
    'projects.edit',
    'projects.delete',
    'site-surveys.view',
    'site-surveys.create',
    'site-surveys.approve',
    'progress.view',
    'progress.create',
    'materials.view',
    'materials.create',
    'materials.edit',
    'material_requests.view',
    'material_requests.create',
    'material_requests.edit',
    'material_requests.delete',
    'material_requests.approve',
    'equipments.view',
    'equipments.create',
    'equipments.edit',
    'finance.view',
    'finance.create',
    'documents.view',
    'documents.create',
    'reports.view',
    'users.view',
    'users.create',
    'users.edit',
    'settings.view',
    'settings.edit',
  ];

  for (const name of permissions) {
    await prisma.permission.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const allPerms = await prisma.permission.findMany();
  const permMap = Object.fromEntries(allPerms.map((p) => [p.name, p.id]));

  const rolePermissionsMatrix = {
    owner: permissions,
    admin: permissions.filter((p) => p !== 'finance.create'),
    administrasi: ['dashboard.view', 'clients.view', 'clients.create', 'clients.edit', 'projects.view', 'projects.create', 'projects.edit', 'documents.view', 'documents.create', 'reports.view', 'finance.view'],
    konsultan: ['dashboard.view', 'projects.view', 'site-surveys.view', 'site-surveys.create', 'progress.view', 'progress.create', 'documents.view', 'documents.create', 'reports.view'],
    pengawas: ['dashboard.view', 'projects.view', 'site-surveys.view', 'site-surveys.create', 'progress.view', 'progress.create', 'material_requests.view', 'material_requests.create', 'equipments.view', 'documents.view'],
    logistik: ['dashboard.view', 'projects.view', 'materials.view', 'materials.create', 'materials.edit', 'material_requests.view', 'material_requests.create', 'material_requests.edit', 'equipments.view', 'equipments.create', 'equipments.edit', 'documents.view'],
    marketing: ['dashboard.view', 'clients.view', 'clients.create', 'clients.edit', 'projects.view', 'documents.view', 'documents.create', 'reports.view'],
    keuangan: ['dashboard.view', 'projects.view', 'finance.view', 'finance.create', 'material_requests.view', 'reports.view', 'documents.view'],
  };

  for (const [roleName, perms] of Object.entries(rolePermissionsMatrix)) {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) continue;
    for (const pName of perms) {
      const permissionId = permMap[pName];
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  const passwordHash = await bcrypt.hash('password', BCRYPT_ROUNDS);
  const demoUsers = [
    { name: 'Direktur CV. Arthamas Graha', username: 'owner', email: 'direktur@arthamasgraha.com', role: 'owner', roleLabel: 'Direktur Utama', avatar: 'DG' },
    { name: 'IT Admin SIMPRO', username: 'admin', email: 'it_admin@arthamasgraha.com', role: 'admin', roleLabel: 'IT Admin', avatar: 'IA' },
    { name: 'Rina Administrasi', username: 'administrasi', email: 'administrasi@arthamasgraha.com', role: 'administrasi', roleLabel: 'Administrasi & Legal', avatar: 'RA' },
    { name: 'Ir. Hendra Konsultan', username: 'konsultan', email: 'konsultan@arthamasgraha.com', role: 'konsultan', roleLabel: 'Konsultan Pengawas', avatar: 'HK' },
    { name: 'Budi Pengawas', username: 'pengawas', email: 'pengawas@arthamasgraha.com', role: 'pengawas', roleLabel: 'Pengawas Lapangan', avatar: 'BP' },
    { name: 'Dedi Logistik', username: 'logistik', email: 'logistik@arthamasgraha.com', role: 'logistik', roleLabel: 'Logistik & Gudang', avatar: 'DL' },
    { name: 'Sari Marketing', username: 'marketing', email: 'marketing@arthamasgraha.com', role: 'marketing', roleLabel: 'Marketing & Klien', avatar: 'SM' },
    { name: 'Dewi Keuangan', username: 'keuangan', email: 'keuangan@arthamasgraha.com', role: 'keuangan', roleLabel: 'Keuangan & Akuntansi', avatar: 'DK' },
  ];

  for (const u of demoUsers) {
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: { ...u, password: passwordHash, status: 'Aktif' },
    });
  }

  const existingClients = await prisma.client.count();
  if (existingClients <= 1) {
    const clientsData = [
      { name: 'Dinas Pekerjaan Umum Provinsi Lampung', company: 'Pemerintah Provinsi Lampung', category: 'Pemerintahan', contactPerson: 'Ir. Hendra Wijaya', phone: '0721-481122', email: 'pu@lampungprov.go.id', address: 'Jl. Wolter Monginsidi No. 69, Bandar Lampung' },
      { name: 'PT Sinar Mulia Propertindo', company: 'Sinar Mulia Group', category: 'Swasta', contactPerson: 'Bpk. Antonius Gunawan', phone: '0721-772340', email: 'procurement@sinarmulia.co.id', address: 'Jl. Kartini No. 118, Tanjung Karang Pusat' },
      { name: 'RSU Harapan Bunda Sejahtera', company: 'Yayasan Harapan Bunda', category: 'Swasta', contactPerson: 'dr. Ratna Kumala', phone: '0725-44510', email: 'fasilitas@rsharapanbunda.id', address: 'Jl. Proklamator Raya No. 22, Lampung Tengah' },
      { name: 'Balai Wilayah Sungai Mesuji Sekampung', company: 'Kementerian PUPR', category: 'Pemerintahan', contactPerson: 'Ir. Bambang Sutrisno', phone: '0721-254890', email: 'bwss@pu.go.id', address: 'Jl. Gatot Subroto No. 50, Pahoman' },
    ];
    for (const c of clientsData) {
      const found = await prisma.client.findFirst({ where: { name: c.name } });
      if (!found) {
        await prisma.client.create({ data: { ...c, status: 'Aktif' } });
      }
    }
  }

  const allClients = await prisma.client.findMany({ orderBy: { id: 'asc' } });
  const c1 = allClients[0];
  const c2 = allClients[1] || c1;
  const c3 = allClients[2] || c1;
  const c4 = allClients[3] || c1;

  const projectsData = [
    { projectCode: 'PRJ-2026-001', name: 'Pembangunan Gedung Arsip Terpadu', location: 'Bandar Lampung', clientId: c1?.id, clientName: c1?.name || 'Dinas PU Lampung', contractValue: 2500000000, budget: 2100000000, spent: 850000000, progress: 42.5, targetProgress: 45.0, deviasi: '-2.5%', startDate: '2026-02-01', endDate: '2026-10-30', manager: 'Ir. Budi Santoso', description: 'Konstruksi gedung arsip 3 lantai struktur beton bertulang.', status: 'aktif' },
    { projectCode: 'PRJ-2026-002', name: 'Cluster Perumahan Griya Arthamas Tahap II', location: 'Rajabasa, Bandar Lampung', clientId: c2?.id, clientName: c2?.name || 'PT Sinar Mulia Propertindo', contractValue: 4200000000, budget: 3600000000, spent: 2150000000, progress: 64.0, targetProgress: 60.0, deviasi: '+4.0%', startDate: '2026-01-15', endDate: '2026-12-20', manager: 'Ir. Hendra Kusuma', description: 'Pembangunan 24 unit rumah tipe 54 lengkap dengan drainase dan jalan paving.', status: 'aktif' },
    { projectCode: 'PRJ-2026-003', name: 'Renovasi Gedung IGD & Poli Terpadu', location: 'Bandar Jaya, Lampung Tengah', clientId: c3?.id, clientName: c3?.name || 'RSU Harapan Bunda', contractValue: 1850000000, budget: 1550000000, spent: 1120000000, progress: 78.0, targetProgress: 75.0, deviasi: '+3.0%', startDate: '2026-03-01', endDate: '2026-09-15', manager: 'Budi Pengawas', description: 'Renovasi ruang IGD, instalasi gas medis, dan lantai epoxy anti-bakteri.', status: 'aktif' },
    { projectCode: 'PRJ-2026-004', name: 'Peningkatan Jalan Akses & Jembatan Box Culvert', location: 'Metro Selatan', clientId: c4?.id, clientName: c4?.name || 'BWS Mesuji Sekampung', contractValue: 3100000000, budget: 2700000000, spent: 540000000, progress: 22.0, targetProgress: 25.0, deviasi: '-3.0%', startDate: '2026-04-10', endDate: '2026-11-30', manager: 'Ir. Budi Santoso', description: 'Perkerasan beton rigid K-350 sepanjang 1,8 km dan box culvert.', status: 'aktif' },
    { projectCode: 'PRJ-2025-012', name: 'Pembangunan Kantor Pemasaran & Gudang Logistik', location: 'Natar, Lampung Selatan', clientId: c2?.id, clientName: c2?.name || 'PT Sinar Mulia Propertindo', contractValue: 1450000000, budget: 1250000000, spent: 1190000000, progress: 100.0, targetProgress: 100.0, deviasi: '+0.0%', startDate: '2025-07-01', endDate: '2025-12-15', manager: 'Ir. Hendra Kusuma', description: 'Konstruksi baja WF dan finishing interior kantor operasional.', status: 'selesai' },
  ];

  for (const p of projectsData) {
    await prisma.project.upsert({
      where: { projectCode: p.projectCode },
      update: {},
      create: p,
    });
  }

  const allProjects = await prisma.project.findMany({ orderBy: { id: 'asc' } });
  const p1 = allProjects[0];
  const p2 = allProjects[1] || p1;
  const p3 = allProjects[2] || p1;
  const p4 = allProjects[3] || p1;

  const materialsData = [
    { code: 'MAT-001', name: 'Semen Portland Tiga Roda (50 kg)', stock: 420, unit: 'Sak', minimumStock: 100, pricePerUnit: 68000, specification: 'SNI 2049:2015 Tipe I', supplier: 'PT Indocement Distribusi' },
    { code: 'MAT-002', name: 'Besi Beton Ulir D13 (12m)', stock: 85, unit: 'Batang', minimumStock: 120, pricePerUnit: 135000, specification: 'BJTS 420B Krakatau Steel', supplier: 'CV Baja Utama Lampung' },
    { code: 'MAT-003', name: 'Pasir Cor Cuci Lampung Timur', stock: 42, unit: 'm³', minimumStock: 15, pricePerUnit: 295000, specification: 'Kadar lumpur < 3%', supplier: 'UD Sumber Alam' },
    { code: 'MAT-004', name: 'Batu Split Pecah Mesin 1/2', stock: 38, unit: 'm³', minimumStock: 15, pricePerUnit: 330000, specification: 'Gradasi beton K-300', supplier: 'UD Sumber Alam' },
    { code: 'MAT-005', name: 'Bata Ringan Hebel 10 cm', stock: 64, unit: 'm³', minimumStock: 20, pricePerUnit: 615000, specification: 'AAC 60x20x10 cm', supplier: 'PT Jaya Celcon' },
    { code: 'MAT-006', name: 'Cat Tembok Eksterior WeatherShield (20L)', stock: 12, unit: 'Pail', minimumStock: 15, pricePerUnit: 1450000, specification: 'Tahan cuaca tropis', supplier: 'Toko Warna Abadi' },
  ];

  for (const m of materialsData) {
    await prisma.material.upsert({
      where: { code: m.code },
      update: {},
      create: m,
    });
  }

  const allMaterials = await prisma.material.findMany({ orderBy: { id: 'asc' } });

  if ((await prisma.siteSurvey.count()) === 0) {
    await prisma.siteSurvey.createMany({
      data: [
        { projectId: p1.id, projectName: p1.name, userName: 'Ir. Hendra Konsultan', areaSize: 1850, elevation: '+14 mdpl', soilType: 'Lempung Berpasir Padat', contour: 'Datar', accessibility: 'Mudah (Akses Truk Tronton)', status: 'approved', reviewerNotes: 'Siap dilanjutkan ke tahap pondasi bore pile.', date: '2026-02-03' },
        { projectId: p2.id, projectName: p2.name, userName: 'Budi Pengawas', areaSize: 4500, elevation: '+28 mdpl', soilType: 'Tanah Merah Laterit', contour: 'Landai 3%', accessibility: 'Baik (Jalan Aspal 6m)', status: 'approved', reviewerNotes: 'Perlu saluran drainase sisi barat.', date: '2026-01-18' },
        { projectId: p4.id, projectName: p4.name, userName: 'Ir. Hendra Konsultan', areaSize: 7200, elevation: '+11 mdpl', soilType: 'Lempung Lunak', contour: 'Sedikit Bergelombang', accessibility: 'Sedang (Perlu Perbaikan Bahu Jalan)', status: 'pending', reviewerNotes: null, date: '2026-04-12' },
        { projectId: p3.id, projectName: p3.name, userName: 'Budi Pengawas', areaSize: 920, elevation: '+19 mdpl', soilType: 'Struktur Eksisting Beton', contour: 'Datar', accessibility: 'Mudah (Area Rumah Sakit)', status: 'pending', reviewerNotes: null, date: '2026-03-04' },
      ],
    });
  }

  if ((await prisma.materialRequest.count()) === 0 && allMaterials.length >= 3) {
    await prisma.materialRequest.createMany({
      data: [
        { projectId: p1.id, projectName: p1.name, materialId: allMaterials[0].id, materialName: allMaterials[0].name, materialUnit: 'Sak', pricePerUnit: 68000, quantity: 150, totalPrice: 10200000, status: 'approved', requestedBy: 'Budi Pengawas', approvedBy: 'Direktur CV. Arthamas Graha', notes: 'Pengecoran kolom lantai 2', date: '2026-04-02' },
        { projectId: p2.id, projectName: p2.name, materialId: allMaterials[1].id, materialName: allMaterials[1].name, materialUnit: 'Batang', pricePerUnit: 135000, quantity: 100, totalPrice: 13500000, status: 'pending', requestedBy: 'Budi Pengawas', approvedBy: null, notes: 'Pembesian sloof blok C1-C8', date: '2026-04-15' },
        { projectId: p4.id, projectName: p4.name, materialId: allMaterials[3].id, materialName: allMaterials[3].name, materialUnit: 'm³', pricePerUnit: 330000, quantity: 25, totalPrice: 8250000, status: 'pending', requestedBy: 'Dedi Logistik', approvedBy: null, notes: 'Lapis pondasi agregat jalan akses', date: '2026-04-18' },
      ],
    });
  }

  const equipmentsData = [
    { code: 'EQ-001', name: 'Excavator Komatsu PC200-8', status: 'Digunakan Proyek', currentProjectId: p4.id, currentProjectName: p4.name, borrowedAt: '2026-04-11', condition: 'Prima / Operasional', dailyCost: 2800000, operator: 'Slamet Riyadi' },
    { code: 'EQ-002', name: 'Concrete Mixer Truck Hino 7 m³', status: 'Digunakan Proyek', currentProjectId: p1.id, currentProjectName: p1.name, borrowedAt: '2026-03-20', condition: 'Prima / Operasional', dailyCost: 1950000, operator: 'Agus Setiawan' },
    { code: 'EQ-003', name: 'Vibratory Roller Sakai SV512', status: 'Tersedia di Pool', currentProjectId: null, currentProjectName: null, borrowedAt: null, condition: 'Prima / Operasional', dailyCost: 1650000, operator: 'Suparno' },
    { code: 'EQ-004', name: 'Genset Silent Perkins 60 kVA', status: 'Digunakan Proyek', currentProjectId: p2.id, currentProjectName: p2.name, borrowedAt: '2026-02-10', condition: 'Baik (Servis Rutin)', dailyCost: 750000, operator: 'Teknisi Lapangan' },
  ];

  for (const eq of equipmentsData) {
    await prisma.equipment.upsert({
      where: { code: eq.code },
      update: {},
      create: eq,
    });
  }

  if ((await prisma.projectTransaction.count()) === 0) {
    await prisma.projectTransaction.createMany({
      data: [
        { projectId: p1.id, projectName: p1.name, category: 'operasional', description: 'Penerimaan Termin 1 Kontrak Gedung Arsip (30%)', amount: 750000000, date: '2026-02-15', type: 'income' },
        { projectId: p2.id, projectName: p2.name, category: 'operasional', description: 'Penerimaan Termin 2 Cluster Griya Arthamas', amount: 1400000000, date: '2026-03-10', type: 'income' },
        { projectId: p1.id, projectName: p1.name, category: 'material', description: 'Pembelian Semen, Besi Ulir, dan Ready Mix K-300', amount: 345000000, date: '2026-03-18', type: 'expense' },
        { projectId: p1.id, projectName: p1.name, category: 'upah', description: 'Upah Tenaga Kerja Struktur Lantai 1 & 2', amount: 185000000, date: '2026-03-28', type: 'expense' },
        { projectId: p2.id, projectName: p2.name, category: 'subkon', description: 'Pembayaran Subkon Pemasangan Atap Baja Ringan', amount: 420000000, date: '2026-04-04', type: 'expense' },
        { projectId: p3.id, projectName: p3.name, category: 'material', description: 'Pengadaan Epoxy Lantai & Partisi Medis IGD', amount: 275000000, date: '2026-04-09', type: 'expense' },
        { projectId: p4.id, projectName: p4.name, category: 'sewa_alat', description: 'Mobilisasi & Sewa Excavator PC200 + Vibro', amount: 115000000, date: '2026-04-14', type: 'expense' },
        { projectId: p2.id, projectName: p2.name, category: 'operasional', description: 'Biaya Perizinan Lingkungan & Listrik Kerja', amount: 48500000, date: '2026-04-16', type: 'expense' },
      ],
    });
  }

  if ((await prisma.projectDocument.count()) === 0) {
    await prisma.projectDocument.createMany({
      data: [
        { name: 'Kontrak_Kerja_Gedung_Arsip_2026.pdf', category: 'kontrak', projectId: p1.id, projectName: p1.name, size: '2.4 MB', uploadedBy: 'Rina Administrasi', date: '2026-02-02' },
        { name: 'DED_Struktur_Beton_Griya_Arthamas.pdf', category: 'ded', projectId: p2.id, projectName: p2.name, size: '8.7 MB', uploadedBy: 'Ir. Hendra Konsultan', date: '2026-01-20' },
        { name: 'RAB_Renovasi_IGD_RSU_Harapan_Bunda.pdf', category: 'rab', projectId: p3.id, projectName: p3.name, size: '1.8 MB', uploadedBy: 'Dewi Keuangan', date: '2026-03-02' },
        { name: 'Laporan_Uji_CBR_Tanah_Metro.pdf', category: 'laporan', projectId: p4.id, projectName: p4.name, size: '3.1 MB', uploadedBy: 'Ir. Hendra Konsultan', date: '2026-04-13' },
      ],
    });
  }

  if ((await prisma.progressReport.count()) === 0) {
    await prisma.progressReport.createMany({
      data: [
        { projectId: p1.id, projectName: p1.name, weekNumber: 8, progress: 42.5, progressGain: 5.5, notes: 'Pengecoran plat lantai 2 zona A selesai 100%, pemasangan bekisting kolom zona B berjalan.', issues: 'Hujan deras 2 hari sempat menunda pekerjaan bekisting.', reporter: 'Budi Pengawas', date: '2026-04-14' },
        { projectId: p2.id, projectName: p2.name, weekNumber: 12, progress: 64.0, progressGain: 4.5, notes: 'Pemasangan rangka atap baja ringan blok A & B selesai, plesteran dinding blok C berjalan.', issues: null, reporter: 'Ir. Hendra Konsultan', date: '2026-04-15' },
        { projectId: p3.id, projectName: p3.name, weekNumber: 6, progress: 78.0, progressGain: 6.0, notes: 'Instalasi pipa gas medis dan pekerjaan plafon akustik ruang tindakan selesai.', issues: null, reporter: 'Budi Pengawas', date: '2026-04-16' },
      ],
    });
  }

  if ((await prisma.activityLog.count()) === 0) {
    await prisma.activityLog.createMany({
      data: [
        { user: 'Direktur CV. Arthamas Graha', action: 'Menyetujui pengajuan material semen proyek Gedung Arsip', target: 'PRJ-2026-001' },
        { user: 'Dewi Keuangan', action: 'Mencatat pembayaran subkon rangka atap Cluster Griya Arthamas', target: 'Rp 420.000.000' },
        { user: 'Budi Pengawas', action: 'Mengunggah laporan progres mingguan Gedung IGD', target: '78.0% (+6.0%)' },
        { user: 'Ir. Hendra Konsultan', action: 'Mengirim hasil survei lokasi Jalan Akses Metro', target: 'Menunggu Validasi' },
      ],
    });
  }

  if ((await prisma.notification.count()) === 0) {
    await prisma.notification.createMany({
      data: [
        { judul: 'Stok Besi Beton Menipis', pesan: 'Besi Beton Ulir D13 tersisa 85 Batang (di bawah batas minimum 120 Batang).', tipe: 'warning', waktu: '10 menit lalu', dibaca: 0 },
        { judul: '2 Survei Lokasi Menunggu Validasi', pesan: 'Survei proyek Jalan Akses Metro dan Renovasi IGD siap ditinjau.', tipe: 'info', waktu: '1 jam lalu', dibaca: 0 },
        { judul: '2 Pengajuan Material Baru', pesan: 'Ada permohonan pengadaan material yang menunggu persetujuan Direktur.', tipe: 'info', waktu: '2 jam lalu', dibaca: 0 },
      ],
    });
  }

  console.log('[SIMPRO Prisma Seed] Data demo lengkap berhasil diisi.');
}

main()
  .catch((err) => {
    console.error('[SIMPRO Prisma Seed] Gagal:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
