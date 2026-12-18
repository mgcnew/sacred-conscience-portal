import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// --- banco falso: cada tabela responde o que o teste definir ---
const tabelas: Record<string, { data: unknown; error: unknown }> = {};
const upserts: Array<Record<string, unknown>> = [];

const builder = (tabela: string) => {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'lt', 'order', 'limit', 'in']) b[m] = () => b;
  b.upsert = (row: Record<string, unknown>) => {
    upserts.push(row);
    return Promise.resolve({ error: tabelas.__upsertError?.error ?? null });
  };
  b.then = (ok: (v: unknown) => unknown) => Promise.resolve(tabelas[tabela] ?? { data: [], error: null }).then(ok);
  return b;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (t: string) => builder(t) },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

import ConvitePartilhaModal from './ConvitePartilhaModal';

// O Node recente expõe um localStorage próprio, vazio, que encobre o do
// jsdom; um armazenamento em memória basta para estes testes.
const memoria = () => {
  let m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => { m = new Map(); },
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
};
vi.stubGlobal('localStorage', memoria());
vi.stubGlobal('sessionStorage', memoria());

const inscricao = (id: string, nome: string, data: string) => ({
  id: `i-${id}`, cerimonia_id: id, cancelada: false, cerimonias: { id, nome, data },
});

const montar = () =>
  render(<MemoryRouter><ConvitePartilhaModal /></MemoryRouter>);

beforeEach(() => {
  for (const k of Object.keys(tabelas)) delete tabelas[k];
  upserts.length = 0;
  localStorage.clear();
  sessionStorage.clear();
  tabelas.inscricoes = { data: [inscricao('c1', 'Cerimônia da Lua', '2026-12-12')], error: null };
  tabelas.depoimentos = { data: [], error: null };
  tabelas.partilha_respostas = { data: [], error: null };
});

describe('ConvitePartilhaModal', () => {
  it('mostra a cerimônia com a data por extenso', async () => {
    montar();
    expect(await screen.findByText('Como foi sua experiência?', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('Cerimônia da Lua')).toBeTruthy();
    expect(screen.getByText('Sábado, 12 de dezembro')).toBeTruthy();
  });

  it('grava a recusa no banco e confirma com gentileza', async () => {
    montar();
    fireEvent.click(await screen.findByText('Não quero partilhar sobre esta cerimônia', {}, { timeout: 5000 }));
    expect(await screen.findByText('Tudo bem.')).toBeTruthy();
    expect(upserts[0]).toMatchObject({ user_id: 'u1', cerimonia_id: 'c1', resposta: 'recusada', adiada_ate: null });
  });

  it('não pergunta sobre cerimônia recusada no banco', async () => {
    tabelas.partilha_respostas = { data: [{ cerimonia_id: 'c1', resposta: 'recusada', adiada_ate: null }], error: null };
    montar();
    await new Promise((r) => setTimeout(r, 3300));
    expect(screen.queryByText('Como foi sua experiência?')).toBeNull();
  });

  it('pula para a próxima cerimônia quando a primeira foi recusada', async () => {
    tabelas.inscricoes = {
      data: [inscricao('c1', 'Cerimônia da Lua', '2026-12-12'), inscricao('c2', 'Cerimônia do Sol', '2026-11-28')],
      error: null,
    };
    tabelas.partilha_respostas = { data: [{ cerimonia_id: 'c1', resposta: 'recusada', adiada_ate: null }], error: null };
    montar();
    expect(await screen.findByText('Cerimônia do Sol', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('leva para o banco a recusa antiga feita só neste aparelho', async () => {
    localStorage.setItem('convite-partilha-skip-u1-c1', '1');
    montar();
    await waitFor(() => expect(upserts[0]).toMatchObject({ cerimonia_id: 'c1', resposta: 'recusada' }), { timeout: 5000 });
    expect(screen.queryByText('Como foi sua experiência?')).toBeNull();
  });

  it('sem a tabela no banco, guarda a recusa no aparelho como antes', async () => {
    tabelas.partilha_respostas = { data: null, error: { code: 'PGRST205' } };
    tabelas.__upsertError = { data: null, error: { code: 'PGRST205' } };
    montar();
    fireEvent.click(await screen.findByText('Não quero partilhar sobre esta cerimônia', {}, { timeout: 5000 }));
    expect(await screen.findByText('Tudo bem.')).toBeTruthy();
    expect(localStorage.getItem('convite-partilha-skip-u1-c1')).toBe('1');
  });

  it('fechar sem escolher não grava nada', async () => {
    montar();
    await screen.findByText('Como foi sua experiência?', {}, { timeout: 5000 });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByText('Como foi sua experiência?')).toBeNull());
    expect(upserts).toHaveLength(0);
    expect(sessionStorage.getItem('convite-partilha-fechado-u1')).toBe('1');
  });
});
