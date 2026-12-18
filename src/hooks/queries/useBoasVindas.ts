import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Quais boas-vindas a pessoa já viu. Fica na tabela boas_vindas_vistas,
 * para valer em qualquer aparelho. As chaves antigas do localStorage são
 * lidas uma vez e levadas para o banco; sem a tabela, o app usa só elas,
 * como antes.
 */

export type EtapaBoasVindas = 'tour' | 'anamnese';

// Chaves antigas: listas de user ids, uma por etapa.
const CHAVE_LOCAL: Record<EtapaBoasVindas, string> = {
  tour: 'welcome_modal_shown',
  anamnese: 'anamnese-onboarding-v1',
};

const vistoNoAparelho = (userId: string, etapa: EtapaBoasVindas) => {
  try {
    const lista: string[] = JSON.parse(localStorage.getItem(CHAVE_LOCAL[etapa]) || '[]');
    return lista.includes(userId);
  } catch {
    return false;
  }
};

const marcarNoAparelho = (userId: string, etapa: EtapaBoasVindas) => {
  try {
    const lista: string[] = JSON.parse(localStorage.getItem(CHAVE_LOCAL[etapa]) || '[]');
    if (!lista.includes(userId)) {
      lista.push(userId);
      localStorage.setItem(CHAVE_LOCAL[etapa], JSON.stringify(lista));
    }
  } catch { /* armazenamento cheio ou bloqueado: o banco basta */ }
};

// PGRST205 / 42P01: a tabela ainda não existe neste banco.
const tabelaAusente = (error: { code?: string } | null) =>
  !!error && (error.code === 'PGRST205' || error.code === '42P01');

const ETAPAS: EtapaBoasVindas[] = ['tour', 'anamnese'];

async function gravar(userId: string, etapa: EtapaBoasVindas) {
  const { error } = await supabase
    .from('boas_vindas_vistas')
    .upsert({ user_id: userId, etapa }, { onConflict: 'user_id,etapa', ignoreDuplicates: true });
  if (error && !tabelaAusente(error)) console.error('Erro ao gravar boas-vindas vistas:', error);
}

async function buscarVistas(userId: string): Promise<Set<EtapaBoasVindas>> {
  const vistas = new Set<EtapaBoasVindas>();
  const noAparelho = ETAPAS.filter((e) => vistoNoAparelho(userId, e));

  const { data, error } = await supabase
    .from('boas_vindas_vistas')
    .select('etapa')
    .eq('user_id', userId);

  if (error) {
    if (!tabelaAusente(error)) {
      // Sem saber o que já foi visto, é melhor não abrir nada do que repetir
      // as boas-vindas para quem já é da casa.
      console.error('Erro ao ler boas-vindas vistas:', error);
      return new Set(ETAPAS);
    }
    noAparelho.forEach((e) => vistas.add(e));
    return vistas;
  }

  for (const row of data ?? []) vistas.add(row.etapa as EtapaBoasVindas);

  // Visto só neste aparelho, antes da tabela existir: leva para o banco.
  for (const etapa of noAparelho) {
    if (vistas.has(etapa)) continue;
    vistas.add(etapa);
    void gravar(userId, etapa);
  }

  return vistas;
}

export function useBoasVindas(userId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ['boas-vindas-vistas', userId];

  const { data: vistas, isSuccess } = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: () => buscarVistas(userId!),
    staleTime: Infinity,
  });

  /** Marca a etapa como vista: some na hora, e o banco guarda para sempre. */
  const marcarVista = (etapa: EtapaBoasVindas) => {
    if (!userId) return;
    queryClient.setQueryData<Set<EtapaBoasVindas>>(queryKey, (atual) => new Set([...(atual ?? []), etapa]));
    marcarNoAparelho(userId, etapa);
    void gravar(userId, etapa);
  };

  return {
    carregado: isSuccess,
    jaViu: (etapa: EtapaBoasVindas) => !!vistas?.has(etapa),
    marcarVista,
  };
}
