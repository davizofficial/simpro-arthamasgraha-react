import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ActivityMonitoringFeed } from '../../src/components/dashboard/ActivityMonitoringFeed';

describe('ActivityMonitoringFeed', () => {
  const sampleActivities = [
    {
      id: 1,
      user: 'Direktur CV. Arthamas Graha',
      action: 'Melakukan login ke sistem SIMPRO',
      target: 'Direktur Utama',
      created_at: new Date(),
    },
    {
      id: 2,
      user: 'Direktur CV. Arthamas Graha',
      action: 'Melakukan logout dari sistem SIMPRO',
      target: 'Direktur Utama',
      created_at: '2026-12-27 10:00:00',
    },
    {
      id: 3,
      user: 'Dewi Keuangan',
      action: 'Mencatat pengeluaran kas proyek',
      target: 'Rp 15.000.000',
      created_at: new Date().toISOString(),
    },
    {
      id: 4,
      user: 'Dedi Logistik',
      action: 'Menambah stok gudang material semen',
      target: '100 Sak',
      created_at: new Date().toISOString(),
    },
  ];

  it('tidak menampilkan badge Live Feed dan merender waktu Date maupun string tanpa error', () => {
    render(<ActivityMonitoringFeed activities={sampleActivities} />);
    expect(screen.queryByText(/Live Feed/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Monitoring Aktivitas Akun & Staf/i)).toBeInTheDocument();
    expect(screen.getByText(/Melakukan login ke sistem SIMPRO/i)).toBeInTheDocument();
    expect(screen.getByText(/Melakukan logout dari sistem SIMPRO/i)).toBeInTheDocument();
  });

  it('memfilter kategori Sesi (Login/Logout) dengan akurat', () => {
    render(<ActivityMonitoringFeed activities={sampleActivities} />);
    fireEvent.click(screen.getByRole('button', { name: /Sesi \(Login\/Logout\)/i }));

    expect(screen.getByText(/Melakukan login ke sistem SIMPRO/i)).toBeInTheDocument();
    expect(screen.getByText(/Melakukan logout dari sistem SIMPRO/i)).toBeInTheDocument();
    expect(screen.queryByText(/Mencatat pengeluaran kas proyek/i)).not.toBeInTheDocument();
  });

  it('mencari aktivitas berdasarkan nama staf atau aksi', () => {
    render(<ActivityMonitoringFeed activities={sampleActivities} />);
    const search = screen.getByPlaceholderText(/Cari staf atau aksi/i);
    fireEvent.change(search, { target: { value: 'Dewi' } });

    expect(screen.getByText(/Mencatat pengeluaran kas proyek/i)).toBeInTheDocument();
    expect(screen.queryByText(/Melakukan login ke sistem SIMPRO/i)).not.toBeInTheDocument();
  });
});
