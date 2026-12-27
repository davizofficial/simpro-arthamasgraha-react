import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AiChatBubble } from '../../src/components/common/AiChatBubble';
import { aiService } from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';

vi.mock('../../src/services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    aiService: {
      summarize: vi.fn(),
      chat: vi.fn(),
    },
  };
});

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('AiChatBubble', () => {
  it('menyembunyikan bubble chat jika user tidak memiliki izin dashboard.view (RBAC)', () => {
    useAuth.mockReturnValue({ can: () => false });
    const { container } = render(<AiChatBubble />);
    expect(container.firstChild).toBeNull();
  });

  it('menampilkan suggestion text sesuai RBAC dan mengirim pesan saat chip diklik', async () => {
    useAuth.mockReturnValue({
      can: (perm) => ['dashboard.view', 'finance.view'].includes(perm),
    });
    aiService.chat.mockResolvedValueOnce({
      success: true,
      data: { reply: 'Proyek Cluster Griya memiliki realisasi terbesar.', model: 'llama-3.3-70b-versatile' },
    });

    render(<AiChatBubble />);
    fireEvent.click(screen.getByRole('button', { name: /Buka Asisten AI SIMPRO/i }));

    expect(screen.getByRole('button', { name: /Proyek paling boros anggaran\?/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Material stok menipis\?/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Proyek paling boros anggaran\?/i }));

    await waitFor(() => {
      expect(screen.getByText(/Proyek Cluster Griya memiliki realisasi terbesar/i)).toBeInTheDocument();
    });
    expect(aiService.chat).toHaveBeenCalledWith('Proyek paling boros anggaran?', null, []);
  });

  it('mengirim pertanyaan manual dari form input bubble chat', async () => {
    useAuth.mockReturnValue({ can: () => true });
    aiService.chat.mockResolvedValueOnce({
      success: true,
      data: { reply: 'Ada 2 survei menunggu validasi.', model: 'llama-3.3-70b-versatile' },
    });

    render(<AiChatBubble />);
    fireEvent.click(screen.getByRole('button', { name: /Buka Asisten AI SIMPRO/i }));

    const input = screen.getByPlaceholderText(/Tanya singkat tentang proyek/i);
    fireEvent.change(input, { target: { value: 'Berapa survei pending?' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => {
      expect(screen.getByText(/Ada 2 survei menunggu validasi/i)).toBeInTheDocument();
    });
    expect(aiService.chat).toHaveBeenCalledWith('Berapa survei pending?', null, []);
  });
});
