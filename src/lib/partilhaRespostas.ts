import { supabase } from '@/integrations/supabase/client';

/**
 * Resposta de cada pessoa ao convite "Como foi sua experiência?", por
 * cerimônia. Vive na tabela partilha_respostas, para valer em qualquer
 * aparelho. Enquanto a migração não estiver aplicada, cai para o
 * localStorage do aparelho, que era o comportamento anterior.
 */

export type RespostaPartilha =
  | { resposta: 'recusada' }
  | { resposta: 'adiada'; adiadaAte: Date };

export type RespostasMap = Record<string, RespostaPartilha | undefined>;

// Chave antiga do "nunca para esta cerimônia", só no aparelho.
const recusaLocalKey = (userId: string, cerimoniaId: string) =>
  `convite-partilha-skip-${userId}-${cerimoniaId}`;

// PGRST205 / 42P01: a tabela ainda não existe neste banco.
const tabelaAusente = (error: { code?: string } | null) =>
  !!error && (error.code === 'PGRST205' || error.code === '42P01');

export const respostaBloqueiaConvite = (r?: RespostaPartilha) => {
  if (!r) return false;
  if (r.resposta === 'recusada') return true;
  return r.adiadaAte.getTime() > Date.now();
};

export async function buscarRespostas(userId: string, cerimoniaIds: string[]): Promise<RespostasMap> {
  const mapa: RespostasMap = {};
  const recusasLocais = cerimoniaIds.filter((id) => localStorage.getItem(recusaLocalKey(userId, id)));

  const { data, error } = await supabase
    .from('partilha_respostas')
    .select('cerimonia_id, resposta, adiada_ate')
    .eq('user_id', userId)
    .in('cerimonia_id', cerimoniaIds);

  if (error) {
    if (!tabelaAusente(error)) console.error('Erro ao ler respostas de partilha:', error);
    recusasLocais.forEach((id) => { mapa[id] = { resposta: 'recusada' }; });
    return mapa;
  }

  for (const row of data ?? []) {
    mapa[row.cerimonia_id] = row.resposta === 'recusada'
      ? { resposta: 'recusada' }
      : { resposta: 'adiada', adiadaAte: new Date(row.adiada_ate) };
  }

  // Quem recusou neste aparelho antes de existir a tabela: leva a recusa
  // para o banco, para que valha também nos outros aparelhos.
  for (const id of recusasLocais) {
    if (mapa[id]?.resposta === 'recusada') continue;
    mapa[id] = { resposta: 'recusada' };
    void responderConvite(userId, id, { resposta: 'recusada' });
  }

  return mapa;
}

/** Grava a resposta. Devolve false só quando nada pôde ser guardado. */
export async function responderConvite(
  userId: string,
  cerimoniaId: string,
  r: RespostaPartilha,
): Promise<boolean> {
  const { error } = await supabase.from('partilha_respostas').upsert(
    {
      user_id: userId,
      cerimonia_id: cerimoniaId,
      resposta: r.resposta,
      adiada_ate: r.resposta === 'adiada' ? r.adiadaAte.toISOString() : null,
      atualizado_em: new Date().toISOString(),
    },
    { onConflict: 'user_id,cerimonia_id' },
  );

  if (!error) {
    if (r.resposta === 'recusada') localStorage.removeItem(recusaLocalKey(userId, cerimoniaId));
    return true;
  }

  if (tabelaAusente(error)) {
    if (r.resposta === 'recusada') localStorage.setItem(recusaLocalKey(userId, cerimoniaId), '1');
    return true;
  }

  console.error('Erro ao gravar resposta de partilha:', error);
  return false;
}

/** true quando a pessoa recusou partilhar sobre esta cerimônia. */
export async function recusouPartilhar(userId: string, cerimoniaId: string) {
  const mapa = await buscarRespostas(userId, [cerimoniaId]);
  return mapa[cerimoniaId]?.resposta === 'recusada';
}
