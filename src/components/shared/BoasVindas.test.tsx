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

import WelcomeModal from './WelcomeModal';
import AnamneseWelcomeModal from './AnamneseWelcomeModal';

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <WelcomeModal />
        <AnamneseWelcomeModal />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const vistas = (...etapas: string[]) => ({ data: etapas.map((etapa) => ({ etapa })), error: null });
const semFicha = { data: null, error: { code: 'PGRST116' } };
const comFicha = { data: { id: 'a1', user_id: 'u1' }, error: null };

beforeEach(() => {
  for (const k of Object.keys(tabelas)) delete tabelas[k];
  upserts.length = 0;
  localStorage.clear();
});

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Boas-vindas', () => {
  it('quem já viu tudo no banco não vê nada, em qualquer aparelho', async () => {
    tabelas.boas_vindas_vistas = vistas('tour', 'anamnese');
    tabelas.anamneses = semFicha;
    montar();
    await esperar(1800);
    expect(screen.queryByText('Seja bem-vindo(a) à sua jornada')).toBeNull();
    expect(screen.queryByText('Bem-vindo(a)')).toBeNull();
  });

  it('quem já tem a ficha nunca vê o aviso da anamnese', async () => {
    tabelas.boas_vindas_vistas = vistas('tour');
    tabelas.anamneses = comFicha;
    montar();
    await esperar(1500);
    expect(screen.queryByText('Seja bem-vindo(a) à sua jornada')).toBeNull();
  });

  it('pessoa nova vê o tour primeiro e o aviso da ficha só depois', async () => {
    tabelas.boas_vindas_vistas = vistas();
    tabelas.anamneses = semFicha;
    montar();
    expect(await screen.findByText('Bem-vindo(a)', {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByText('Seja bem-vindo(a) à sua jornada')).toBeNull();

    fireEvent.click(screen.getByText('Pular'));
    expect(upserts).toContainEqual({ tabela: 'boas_vindas_vistas', row: { user_id: 'u1', etapa: 'tour' } });

    expect(await screen.findByText('Seja bem-vindo(a) à sua jornada', {}, { timeout: 3000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('Fazer mais tarde'));
    expect(upserts).toContainEqual({ tabela: 'boas_vindas_vistas', row: { user_id: 'u1', etapa: 'anamnese' } });
    await waitFor(() => expect(screen.queryByText('Seja bem-vindo(a) à sua jornada')).toBeNull());
  });

  it('o que foi visto só neste aparelho sobe para o banco e não reabre', async () => {
    localStorage.setItem('welcome_modal_shown', JSON.stringify(['u1']));
    localStorage.setItem('anamnese-onboarding-v1', JSON.stringify(['u1']));
    tabelas.boas_vindas_vistas = vistas();
    tabelas.anamneses = semFicha;
    montar();
    await esperar(1800);
    expect(screen.queryByText('Bem-vindo(a)')).toBeNull();
    expect(screen.queryByText('Seja bem-vindo(a) à sua jornada')).toBeNull();
    expect(upserts.map((u) => u.row.etapa).sort()).toEqual(['anamnese', 'tour']);
  });

  it('se o banco falhar, não abre nada em vez de repetir', async () => {
    tabelas.boas_vindas_vistas = { data: null, error: { code: '500', message: 'fora do ar' } };
    tabelas.anamneses = semFicha;
    montar();
    await esperar(1800);
    expect(screen.queryByText('Bem-vindo(a)')).toBeNull();
    expect(screen.queryByText('Seja bem-vindo(a) à sua jornada')).toBeNull();
  });
});
