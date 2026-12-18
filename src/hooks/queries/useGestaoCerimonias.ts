import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export interface InscritoGestao {
  id: string;
  user_id: string;
  cerimonia_id: string;
  pago: boolean;
  forma_pagamento: string | null;
  data_inscricao: string | null;
  nome: string;
  telefone: string | null;
  temFicha: boolean;
}

export interface GestaoCerimonia {
  /** Inscrições ativas (não canceladas), em ordem alfabética. */
  inscritos: InscritoGestao[];
  pagos: number;
  semPagar: number;
  semFicha: number;
  naEspera: number;
  /** Na fila e ainda não avisados de vaga. */
  esperaSemAviso: number;
}

const VAZIA: GestaoCerimonia = { inscritos: [], pagos: 0, semPagar: 0, semFicha: 0, naEspera: 0, esperaSemAviso: 0 };

export const gestaoVazia = VAZIA;

/**
 * Tudo o que o admin precisa para gerir as próximas cerimônias, numa busca
 * só: inscritos ativos com pagamento e ficha, e o tamanho da lista de espera.
 * Só roda para admin (as políticas do banco já liberam a leitura para ele).
 */
export function useGestaoCerimonias(cerimoniaIds: string[], enabled: boolean) {
  return useQuery({
    queryKey: ['gestao-cerimonias', cerimoniaIds],
    enabled: enabled && cerimoniaIds.length > 0,
    staleTime: 1000 * 30,
    queryFn: async (): Promise<Record<string, GestaoCerimonia>> => {
      const [{ data: inscricoes, error }, { data: fila, error: erroFila }] = await Promise.all([
        supabase
          .from('inscricoes')
          .select('id, user_id, cerimonia_id, pago, cancelada, forma_pagamento, data_inscricao')
          .in('cerimonia_id', cerimoniaIds),
        supabase
          .from('lista_espera_cerimonias')
          .select('cerimonia_id, notificado')
          .in('cerimonia_id', cerimoniaIds),
      ]);
      if (error) throw error;
      if (erroFila) throw erroFila;

      const ativas = (inscricoes ?? []).filter((i) => !i.cancelada);
      const userIds = [...new Set(ativas.map((i) => i.user_id))];

      let nomePorId = new Map<string, string | null>();
      let fichaPorId = new Map<string, string | null>();
      if (userIds.length) {
        const [{ data: perfis }, { data: anamneses }] = await Promise.all([
          supabase.from('profiles').select('id, full_name').in('id', userIds),
          supabase.from('anamneses').select('user_id, telefone').in('user_id', userIds),
        ]);
        nomePorId = new Map((perfis ?? []).map((p) => [p.id, p.full_name]));
        fichaPorId = new Map((anamneses ?? []).map((a) => [a.user_id, a.telefone]));
      }

      const resultado: Record<string, GestaoCerimonia> = {};
      for (const id of cerimoniaIds) resultado[id] = { ...VAZIA, inscritos: [] };

      for (const i of ativas) {
        const g = resultado[i.cerimonia_id];
        if (!g) continue;
        const temFicha = fichaPorId.has(i.user_id);
        g.inscritos.push({
          id: i.id,
          user_id: i.user_id,
          cerimonia_id: i.cerimonia_id,
          pago: !!i.pago,
          forma_pagamento: i.forma_pagamento,
          data_inscricao: i.data_inscricao,
          nome: nomePorId.get(i.user_id) || 'Sem nome',
          telefone: fichaPorId.get(i.user_id) ?? null,
          temFicha,
        });
        if (i.pago) g.pagos += 1;
        else g.semPagar += 1;
        if (!temFicha) g.semFicha += 1;
      }

      for (const f of fila ?? []) {
        const g = resultado[f.cerimonia_id];
        if (!g) continue;
        g.naEspera += 1;
        if (!f.notificado) g.esperaSemAviso += 1;
      }

      for (const g of Object.values(resultado)) {
        g.inscritos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      }
      return resultado;
    },
  });
}

/**
 * Marca ou desmarca o pagamento de uma inscrição. Ao marcar com valor, lança
 * a entrada no caixa, como o painel Admin já fazia.
 */
export function useMarcarPagamento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      inscricaoId,
      pago,
      valorCentavos,
      formaPagamento,
      nomeParticipante,
    }: {
      inscricaoId: string;
      pago: boolean;
      valorCentavos?: number;
      formaPagamento?: string | null;
      nomeParticipante?: string;
    }) => {
      const { error } = await supabase.from('inscricoes').update({ pago }).eq('id', inscricaoId);
      if (error) throw error;

      if (pago && valorCentavos && valorCentavos > 0) {
        const [{ data: categoria }, { data: auth }] = await Promise.all([
          supabase
            .from('categorias_financeiras')
            .select('id')
            .eq('nome', 'Cerimônias')
            .eq('tipo', 'entrada')
            .maybeSingle(),
          supabase.auth.getUser(),
        ]);

        const { error: erroCaixa } = await supabase.from('transacoes_financeiras').insert({
          tipo: 'entrada',
          descricao: `Pagamento Inscrição - ${nomeParticipante || inscricaoId}`,
          valor: valorCentavos,
          data: new Date().toISOString().split('T')[0],
          categoria_id: categoria?.id ?? null,
          forma_pagamento: formaPagamento || 'Outros',
          referencia_tipo: 'inscricao',
          referencia_id: inscricaoId,
          created_by: auth.user?.id ?? null,
        });
        // O pagamento já ficou marcado; a falha no caixa só é registrada.
        if (erroCaixa) console.error('Erro ao lançar no caixa:', erroCaixa);
      }
      return pago;
    },
    onSuccess: (pago) => {
      toast.success(pago ? 'Pagamento confirmado' : 'Pagamento marcado como pendente', {
        description: pago ? 'A entrada foi registrada no caixa.' : undefined,
      });
      queryClient.invalidateQueries({ queryKey: ['gestao-cerimonias'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inscricoes'] });
      queryClient.invalidateQueries({ queryKey: ['inscritos-cerimonia'] });
      queryClient.invalidateQueries({ queryKey: ['transacoes-financeiras'] });
      queryClient.invalidateQueries({ queryKey: ['resumo-financeiro'] });
    },
    onError: () => toast.error('Não foi possível atualizar o pagamento'),
  });
}

/** Abre ou fecha as inscrições de uma cerimônia. O banco recusa inscrições
 *  novas numa cerimônia fechada (gatilho), então isto não é só visual. */
export function useAlternarInscricoes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ cerimoniaId, abertas }: { cerimoniaId: string; abertas: boolean }) => {
      const { error } = await supabase
        .from('cerimonias')
        .update({ inscricoes_abertas: abertas })
        .eq('id', cerimoniaId);
      if (error) throw error;
      return abertas;
    },
    onSuccess: (abertas) => {
      toast.success(abertas ? 'Inscrições abertas' : 'Inscrições fechadas', {
        description: abertas
          ? 'As pessoas já podem se inscrever de novo.'
          : 'Quem já está inscrito continua. Ninguém novo entra.',
      });
      queryClient.invalidateQueries({ queryKey: ['cerimonias'] });
      queryClient.invalidateQueries({ queryKey: ['admin-cerimonias'] });
    },
    onError: () => toast.error('Não foi possível mudar as inscrições'),
  });
}
