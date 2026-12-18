import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// --- banco falso ---
const tabelas: Record<string, { data: unknown; error: unknown }> = {};
const upserts: Array<{ tabela: string; row: Record<string, unknown> }> = [];

const builder = (tabela: string) => {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'order', 'limit']) b[m] = () => b;
  b.single = () => Promise.resolve(tabelas[tabela] ?? { data: null, error: { code: 'PGRST116' } });
  b.upsert = (row: Record<string, unknown>) => {
    upserts.push({ tabela, row });
    return Promise.resolve({ error: null });
  };
  b.then = (ok: (v: unknown) => unknown) => Promise.resolve(tabelas[tabela] ?? { data: [], error: null }).then(ok);
  return b;
};

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (t: string) => builder(t) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));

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

import WelcomeModal from './WelcomeModal';
import { reservarJanela } from '@/lib/janelaDaVisita';

const TITULO = 'Que bom ter você aqui';

const montar = (rota = '/') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[rota]}>
        <WelcomeModal />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const vistas = (...etapas: string[]) => ({ data: etapas.map((etapa) => ({ etapa })), error: null });

beforeEach(() => {
  for (const k of Object.keys(tabelas)) delete tabelas[k];
  upserts.length = 0;
  localStorage.clear();
  sessionStorage.clear();
});

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Tour de boas-vindas', () => {
  it('quem já viu no banco não vê de novo, em qualquer aparelho', async () => {
    tabelas.boas_vindas_vistas = vistas('tour');
    montar();
    await esperar(1500);
    expect(screen.queryByText(TITULO)).toBeNull();
  });

  it('pessoa nova vê três telas e, ao terminar, fica gravado', async () => {
    tabelas.boas_vindas_vistas = vistas();
    montar();
    expect(await screen.findByText(TITULO, {}, { timeout: 3000 })).toBeTruthy();
    fireEvent.click(screen.getByText('Continuar'));
    expect(screen.getByText('Como funciona')).toBeTruthy();
    fireEvent.click(screen.getByText('Continuar'));
    expect(screen.getByText('Por onde começar')).toBeTruthy();
    fireEvent.click(screen.getByText('Entrar no templo'));
    expect(upserts).toContainEqual({ tabela: 'boas_vindas_vistas', row: { user_id: 'u1', etapa: 'tour' } });
    await waitFor(() => expect(screen.queryByText('Por onde começar')).toBeNull());
  });

  it('não abre por cima da ficha nem de outras páginas, só na inicial', async () => {
    tabelas.boas_vindas_vistas = vistas();
    montar('/anamnese');
    await esperar(1500);
    expect(screen.queryByText(TITULO)).toBeNull();
  });

  it('se outra janela já abriu nesta visita, o tour espera a próxima', async () => {
    tabelas.boas_vindas_vistas = vistas();
    reservarJanela('convite-partilha');
    montar();
    await esperar(1500);
    expect(screen.queryByText(TITULO)).toBeNull();
    expect(upserts).toEqual([]);
  });

  it('o que foi visto só neste aparelho sobe para o banco e não reabre', async () => {
    localStorage.setItem('welcome_modal_shown', JSON.stringify(['u1']));
    tabelas.boas_vindas_vistas = vistas();
    montar();
    await esperar(1500);
    expect(screen.queryByText(TITULO)).toBeNull();
    expect(upserts.map((u) => u.row.etapa)).toContain('tour');
  });

  it('se o banco falhar, não abre nada em vez de repetir', async () => {
    tabelas.boas_vindas_vistas = { data: null, error: { code: '500', message: 'fora do ar' } };
    montar();
    await esperar(1500);
    expect(screen.queryByText(TITULO)).toBeNull();
  });
});
