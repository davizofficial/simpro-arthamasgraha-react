export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SIMPRO CV. Arthamas Graha REST API',
    version: '1.0.0',
    description:
      'Dokumentasi resmi RESTful API Sistem Informasi Manajemen Proyek (SIMPRO) CV. Arthamas Graha dengan autentikasi JWT HttpOnly Cookie, RBAC, Prisma ORM (PostgreSQL Neon), dan Integrasi Groq LLM.',
  },
  servers: [
    { url: '/api', description: 'API Base Path' },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'simpro_session',
      },
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Cek status kesehatan server & koneksi database',
        security: [],
        responses: { 200: { description: 'Server sehat' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login pengguna dan menerbitkan JWT HttpOnly cookie',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'password'],
                properties: {
                  username: { type: 'string', example: 'owner' },
                  password: { type: 'string', example: 'password' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Login berhasil' }, 401: { description: 'Kredensial tidak valid' } },
      },
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Ambil profil sesi aktif', responses: { 200: { description: 'Profil pengguna' } } },
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Logout dan hapus cookie sesi', responses: { 200: { description: 'Logout berhasil' } } },
    },
    '/dashboard': {
      get: { tags: ['Dashboard'], summary: 'Ringkasan KPI proyek, keuangan, dan aktivitas terbaru', responses: { 200: { description: 'Data dashboard' } } },
    },
    '/projects': {
      get: { tags: ['Projects'], summary: 'Daftar seluruh proyek', responses: { 200: { description: 'Daftar proyek' } } },
      post: { tags: ['Projects'], summary: 'Tambah proyek baru', responses: { 201: { description: 'Proyek dibuat' } } },
    },
    '/projects/{id}': {
      get: {
        tags: ['Projects'],
        summary: 'Detail proyek berdasarkan ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail proyek' }, 404: { description: 'Tidak ditemukan' } },
      },
    },
    '/clients': {
      get: { tags: ['Clients'], summary: 'Daftar klien & vendor', responses: { 200: { description: 'Daftar klien' } } },
      post: { tags: ['Clients'], summary: 'Tambah klien baru', responses: { 201: { description: 'Klien dibuat' } } },
    },
    '/site-surveys': {
      get: { tags: ['Surveys'], summary: 'Daftar survei lokasi', responses: { 200: { description: 'Daftar survei' } } },
      post: { tags: ['Surveys'], summary: 'Buat laporan survei baru', responses: { 201: { description: 'Survei dibuat' } } },
    },
    '/progress': {
      get: { tags: ['Progress'], summary: 'Daftar laporan progres mingguan', responses: { 200: { description: 'Daftar progres' } } },
      post: { tags: ['Progress'], summary: 'Catat progres fisik baru', responses: { 201: { description: 'Progres dicatat' } } },
    },
    '/materials': {
      get: { tags: ['Logistics'], summary: 'Katalog stok material gudang', responses: { 200: { description: 'Daftar material' } } },
      post: { tags: ['Logistics'], summary: 'Tambah item material baru', responses: { 201: { description: 'Material ditambahkan' } } },
    },
    '/material-requests': {
      get: { tags: ['Logistics'], summary: 'Daftar pengajuan material', responses: { 200: { description: 'Daftar pengajuan' } } },
      post: { tags: ['Logistics'], summary: 'Buat pengajuan material baru', responses: { 201: { description: 'Pengajuan dibuat' } } },
    },
    '/equipments': {
      get: { tags: ['Equipments'], summary: 'Daftar alat berat & aset', responses: { 200: { description: 'Daftar alat' } } },
      post: { tags: ['Equipments'], summary: 'Tambah unit alat berat', responses: { 201: { description: 'Alat ditambahkan' } } },
    },
    '/finance': {
      get: { tags: ['Finance'], summary: 'Ringkasan kas & transaksi proyek', responses: { 200: { description: 'Data keuangan' } } },
    },
    '/finance/transactions': {
      post: { tags: ['Finance'], summary: 'Catat transaksi pemasukan / pengeluaran', responses: { 201: { description: 'Transaksi dicatat' } } },
    },
    '/documents': {
      get: { tags: ['Documents'], summary: 'Daftar dokumen proyek', responses: { 200: { description: 'Daftar dokumen' } } },
      post: { tags: ['Documents'], summary: 'Unggah metadata dokumen proyek', responses: { 201: { description: 'Dokumen disimpan' } } },
    },
    '/reports': {
      get: { tags: ['Reports'], summary: 'Data laporan proyek & keuangan', responses: { 200: { description: 'Data laporan' } } },
    },
    '/users': {
      get: { tags: ['Users'], summary: 'Daftar pengguna internal & hak akses', responses: { 200: { description: 'Daftar pengguna' } } },
      post: { tags: ['Users'], summary: 'Tambah pengguna baru', responses: { 201: { description: 'Pengguna dibuat' } } },
    },
    '/ai/summarize': {
      post: {
        tags: ['AI Assistant (Groq)'],
        summary: 'Generate ringkasan eksekutif & analisis risiko proyek dengan Groq LLM',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { project_id: { type: 'integer', nullable: true, example: 1 } },
              },
            },
          },
        },
        responses: { 200: { description: 'Ringkasan AI berhasil dibuat' }, 503: { description: 'GROQ_API_KEY belum diatur' } },
      },
    },
    '/ai/chat': {
      post: {
        tags: ['AI Assistant (Groq)'],
        summary: 'Tanya jawab interaktif berbasis data proyek & keuangan SIMPRO',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: {
                  message: { type: 'string', example: 'Proyek mana yang pengeluarannya paling besar?' },
                  project_id: { type: 'integer', nullable: true },
                  history: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        role: { type: 'string', enum: ['user', 'assistant'] },
                        content: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Jawaban AI berhasil dibuat' }, 400: { description: 'Input tidak valid' } },
      },
    },
  },
};
