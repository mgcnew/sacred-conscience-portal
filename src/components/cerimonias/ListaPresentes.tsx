import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { FilterChips } from '@/components/ui/filter-chips';
import { AlertTriangle, Camera, CameraOff, Check, ChevronDown, Loader2, Pill, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { parseDateString } from '@/lib/date-utils';

interface AnamneseDetalhes {
  id: string;
  user_id: string;
  aceite_uso_imagem: boolean;
  uso_medicamentos: string | null;
  uso_antidepressivos: boolean;
  tipo_antidepressivo: string | null;
  pressao_alta: boolean;
  problemas_cardiacos: boolean;
  problemas_respiratorios: boolean;
  problemas_renais: boolean;
  problemas_hepaticos: boolean;
  historico_convulsivo: boolean;
  diabetes: boolean;
  transtorno_psiquiatrico: boolean;
  transtorno_psiquiatrico_qual: string | null;
  gestante_lactante: boolean;
  alergias: string | null;
  restricao_alimentar: string | null;
}

interface InscritoComDetalhes {
  id: string;
  user_id: string;
  cerimonia_id: string;
  forma_pagamento: string | null;
  pago: boolean;
  cancelada: boolean;
  presenca_confirmada: boolean;
  data_inscricao: string;
  profile: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
  anamnese: AnamneseDetalhes | null;
  pagamento: {
    id: string;
    mp_status: string | null;
    valor_centavos: number;
  } | null;
}

interface Cerimonia {
  id: string;
  nome: string | null;
  medicina_principal: string;
  data: string;
}

type Filtro = 'todos' | 'faltam' | 'chegaram' | 'atencao';

// ---------- regras ----------

const CONDICOES: [keyof AnamneseDetalhes, string][] = [
  ['pressao_alta', 'Pressão alta'],
  ['problemas_cardiacos', 'Problema cardíaco'],
  ['problemas_respiratorios', 'Problema respiratório'],
  ['problemas_renais', 'Problema renal'],
  ['problemas_hepaticos', 'Problema hepático'],
  ['historico_convulsivo', 'Histórico de convulsão'],
  ['diabetes', 'Diabetes'],
  ['transtorno_psiquiatrico', 'Transtorno psiquiátrico'],
  ['gestante_lactante', 'Gestante ou lactante'],
  ['uso_antidepressivos', 'Usa antidepressivo'],
];

function condicoesDe(anamnese: AnamneseDetalhes | null): string[] {
  if (!anamnese) return [];
  return CONDICOES.filter(([campo]) => anamnese[campo]).map(([, rotulo]) => rotulo);
}

const temTexto = (s: string | null | undefined) => !!s && s.trim() !== '';

/** Pede atenção da equipe: condição de saúde, remédio, alergia ou ficha em falta. */
function pedeAtencao(i: InscritoComDetalhes): boolean {
  return (
    !i.anamnese ||
    condicoesDe(i.anamnese).length > 0 ||
    temTexto(i.anamnese.uso_medicamentos) ||
    temTexto(i.anamnese.alergias)
  );
}

function estaPago(i: InscritoComDetalhes): boolean {
  return i.pago || i.pagamento?.mp_status === 'approved';
}

function situacaoPagamento(i: InscritoComDetalhes): { rotulo: string; pendente: boolean } {
  if (estaPago(i)) return { rotulo: 'Pago', pendente: false };
  if (i.forma_pagamento === 'dinheiro' || i.forma_pagamento === 'presencial') {
    return { rotulo: 'Paga no local', pendente: true };
  }
  if (i.forma_pagamento === 'pix') return { rotulo: 'Pix pendente', pendente: true };
  return { rotulo: 'Pagamento pendente', pendente: true };
}

function nomeDe(i: InscritoComDetalhes): string {
  return i.profile?.full_name?.trim() || 'Sem nome';
}

const normaliza = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------- componente ----------

/**
 * Check-in na porta da cerimônia. Feito para o celular de quem recebe as
 * pessoas: a cerimônia mais próxima já vem escolhida, a busca acha o nome
 * em duas letras, e marcar presença responde na hora, sem esperar o banco.
 */
const ListaPresentes: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedCerimonia, setSelectedCerimonia] = useState<string>('');
  const [aberto, setAberto] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const { data: cerimonias, isLoading: loadingCerimonias } = useQuery({
    queryKey: ['cerimonias-futuras-lista'],
    queryFn: async () => {
      const hoje = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('cerimonias')
        .select('id, nome, medicina_principal, data')
        .gte('data', hoje)
        .order('data', { ascending: true });
      if (error) throw error;
      return data as Cerimonia[];
    },
  });

  // A de hoje (ou a próxima) já vem escolhida: na porta ninguém quer abrir
  // uma caixa de seleção antes de começar.
  useEffect(() => {
    if (!selectedCerimonia && cerimonias && cerimonias.length > 0) {
      setSelectedCerimonia(cerimonias[0].id);
    }
  }, [cerimonias, selectedCerimonia]);

  const queryKey = ['inscritos-cerimonia', selectedCerimonia];

  const { data: inscritos, isLoading: loadingInscritos } = useQuery({
    queryKey,
    enabled: !!selectedCerimonia,
    queryFn: async () => {
      const { data: inscricoes, error: errInsc } = await supabase
        .from('inscricoes')
        .select('id, user_id, cerimonia_id, forma_pagamento, pago, cancelada, presenca_confirmada, data_inscricao')
        .eq('cerimonia_id', selectedCerimonia)
        .eq('cancelada', false)
        .order('data_inscricao', { ascending: true });

      if (errInsc) throw errInsc;
      if (!inscricoes?.length) return [];

      const userIds = inscricoes.map(i => i.user_id);

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', userIds);

      const { data: anamneses } = await supabase
        .from('anamneses')
        .select(`
          id, user_id, aceite_uso_imagem, uso_medicamentos, uso_antidepressivos,
          tipo_antidepressivo, pressao_alta, problemas_cardiacos, problemas_respiratorios,
          problemas_renais, problemas_hepaticos, historico_convulsivo, diabetes,
          transtorno_psiquiatrico, transtorno_psiquiatrico_qual, gestante_lactante,
          alergias, restricao_alimentar
        `)
        .in('user_id', userIds);

      const inscricaoIds = inscricoes.map(i => i.id);
      const { data: pagamentos } = await supabase
        .from('pagamentos')
        .select('id, inscricao_id, mp_status, valor_centavos')
        .in('inscricao_id', inscricaoIds);

      return inscricoes.map(insc => ({
        ...insc,
        profile: profiles?.find(p => p.id === insc.user_id) || null,
        anamnese: anamneses?.find(a => a.user_id === insc.user_id) || null,
        pagamento: pagamentos?.find(p => p.inscricao_id === insc.id) || null,
      })) as InscritoComDetalhes[];
    },
  });

  // Marca na tela antes de o banco responder. Se der erro, volta como
  // estava e avisa — na porta, esperar um segundo a cada nome atrasa a fila.
  const togglePresenca = useMutation({
    mutationFn: async ({ id, atual }: { id: string; atual: boolean }) => {
      const { error } = await supabase
        .from('inscricoes')
        .update({ presenca_confirmada: !atual })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, atual }) => {
      await queryClient.cancelQueries({ queryKey });
      const anterior = queryClient.getQueryData<InscritoComDetalhes[]>(queryKey);
      queryClient.setQueryData<InscritoComDetalhes[]>(queryKey, lista =>
        lista?.map(i => (i.id === id ? { ...i, presenca_confirmada: !atual } : i))
      );
      return { anterior };
    },
    onError: (_erro, _vars, contexto) => {
      if (contexto?.anterior) queryClient.setQueryData(queryKey, contexto.anterior);
      toast.error('Não foi possível marcar a presença', { description: 'Confira a conexão e tente de novo.' });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ['admin-inscricoes'] });
    },
  });

  const ordenados = useMemo(
    () => [...(inscritos ?? [])].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt-BR')),
    [inscritos]
  );

  const contagem = useMemo(() => {
    const lista = inscritos ?? [];
    const chegaram = lista.filter(i => i.presenca_confirmada).length;
    return {
      total: lista.length,
      chegaram,
      faltam: lista.length - chegaram,
      atencao: lista.filter(pedeAtencao).length,
      semImagem: lista.filter(i => i.anamnese && !i.anamnese.aceite_uso_imagem).length,
      semPagar: lista.filter(i => !estaPago(i)).length,
    };
  }, [inscritos]);

  const visiveis = useMemo(() => {
    const termo = normaliza(busca.trim());
    return ordenados.filter(i => {
      if (termo && !normaliza(nomeDe(i)).includes(termo)) return false;
      if (filtro === 'faltam') return !i.presenca_confirmada;
      if (filtro === 'chegaram') return i.presenca_confirmada;
      if (filtro === 'atencao') return pedeAtencao(i);
      return true;
    });
  }, [ordenados, busca, filtro]);

  const trocarCerimonia = (id: string) => {
    setSelectedCerimonia(id);
    setAberto(null);
    setBusca('');
    setFiltro('todos');
  };

  if (loadingCerimonias) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    );
  }

  if (!cerimonias || cerimonias.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center">
        <img src="/ilustracoes/cerimonias.png" alt="" width={80} height={80} loading="lazy" className="h-20 w-20" />
        <p className="mt-3 text-[15px] font-semibold text-foreground">Nenhuma cerimônia marcada</p>
        <p className="mt-1 text-sm text-muted-foreground">O check-in abre quando houver uma data na agenda.</p>
      </div>
    );
  }

  const progresso = contagem.total > 0 ? Math.round((contagem.chegaram / contagem.total) * 100) : 0;

  return (
    <div className="space-y-4">
      {cerimonias.length > 1 ? (
        <Select value={selectedCerimonia} onValueChange={trocarCerimonia}>
          <SelectTrigger className="h-12 rounded-xl text-left text-[15px] font-medium" aria-label="Cerimônia">
            <SelectValue placeholder="Escolha a cerimônia" />
          </SelectTrigger>
          <SelectContent>
            {cerimonias.map(c => (
              <SelectItem key={c.id} value={c.id}>
                {format(parseDateString(c.data), 'd MMM', { locale: ptBR })} · {c.nome || c.medicina_principal}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-[15px] font-semibold text-foreground">
          {cerimonias[0].nome || cerimonias[0].medicina_principal}
          <span className="font-normal text-muted-foreground">
            {' · '}
            {format(parseDateString(cerimonias[0].data), "d 'de' MMMM", { locale: ptBR })}
          </span>
        </p>
      )}

      {loadingInscritos || !inscritos ? (
        <div className="space-y-2">
          <Skeleton className="h-28 w-full rounded-2xl" />
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
        </div>
      ) : inscritos.length === 0 ? (
        <div className="rounded-2xl border border-border/70 bg-card px-6 py-10 text-center">
          <p className="text-[15px] font-semibold text-foreground">Ninguém inscrito ainda</p>
          <p className="mt-1 text-sm text-muted-foreground">Quem se inscrever aparece aqui para o check-in.</p>
        </div>
      ) : (
        <>
          {/* Placar: o número que importa na porta, grande; o resto numa linha. */}
          <div className="rounded-2xl bg-canopy p-4 text-canopy-foreground">
            <div className="flex items-end justify-between gap-3">
              <p className="text-sm text-canopy-muted">Chegaram</p>
              <p className="text-sm text-canopy-muted">
                {contagem.faltam === 0 ? 'Todos chegaram' : `Faltam ${contagem.faltam}`}
              </p>
            </div>
            <p className="mt-1 text-3xl font-semibold tabular-nums leading-none">
              {contagem.chegaram}
              <span className="text-lg font-medium text-canopy-muted"> de {contagem.total}</span>
            </p>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-canopy-foreground/15"
              role="progressbar"
              aria-valuenow={contagem.chegaram}
              aria-valuemin={0}
              aria-valuemax={contagem.total}
              aria-label="Presenças marcadas"
            >
              <div className="h-full rounded-full bg-sacred-gold transition-[width] duration-300" style={{ width: `${progresso}%` }} />
            </div>
            {(contagem.atencao > 0 || contagem.semImagem > 0 || contagem.semPagar > 0) && (
              <p className="mt-3 text-sm text-canopy-muted">
                {[
                  contagem.atencao > 0 && `${contagem.atencao} pedem atenção`,
                  contagem.semImagem > 0 && `${contagem.semImagem} sem foto`,
                  contagem.semPagar > 0 && `${contagem.semPagar} sem pagar`,
                ].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar pelo nome"
              aria-label="Buscar pelo nome"
              className="h-12 rounded-xl pl-10 pr-10 text-base"
              enterKeyHint="search"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                aria-label="Limpar busca"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <FilterChips
            label="Mostrar"
            value={filtro}
            onChange={v => setFiltro(v as Filtro)}
            options={[
              { value: 'todos', label: 'Todos', count: contagem.total },
              { value: 'faltam', label: 'Faltam', count: contagem.faltam },
              { value: 'chegaram', label: 'Chegaram', count: contagem.chegaram },
              ...(contagem.atencao > 0 ? [{ value: 'atencao', label: 'Atenção', count: contagem.atencao }] : []),
            ]}
          />

          {visiveis.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {busca ? `Ninguém com "${busca}" nesta lista.` : filtro === 'faltam' ? 'Todos já chegaram.' : 'Ninguém aqui ainda.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {visiveis.map(inscrito => (
                <LinhaInscrito
                  key={inscrito.id}
                  inscrito={inscrito}
                  aberto={aberto === inscrito.id}
                  onAbrir={() => setAberto(a => (a === inscrito.id ? null : inscrito.id))}
                  onPresenca={() => togglePresenca.mutate({ id: inscrito.id, atual: inscrito.presenca_confirmada })}
                  salvando={togglePresenca.isPending && togglePresenca.variables?.id === inscrito.id}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
};

// ---------- linha de cada pessoa ----------

const LinhaInscrito: React.FC<{
  inscrito: InscritoComDetalhes;
  aberto: boolean;
  onAbrir: () => void;
  onPresenca: () => void;
  salvando: boolean;
}> = ({ inscrito, aberto, onAbrir, onPresenca, salvando }) => {
  const nome = nomeDe(inscrito);
  const presente = inscrito.presenca_confirmada;
  const pagamento = situacaoPagamento(inscrito);
  const a = inscrito.anamnese;
  const condicoes = condicoesDe(a);
  const atencao = pedeAtencao(inscrito);
  const semImagem = !!a && !a.aceite_uso_imagem;
  const detalhesId = `detalhes-${inscrito.id}`;

  return (
    <li
      className={cn(
        'overflow-hidden rounded-2xl border bg-card transition-colors',
        presente ? 'border-success/40' : 'border-border/70'
      )}
    >
      <div className="flex items-center gap-3 p-3">
        <button
          type="button"
          onClick={onAbrir}
          aria-expanded={aberto}
          aria-controls={detalhesId}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
        >
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarImage src={inscrito.profile?.avatar_url || undefined} alt="" />
            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
              {nome.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-foreground">{nome}</p>
            <div className="mt-0.5 flex items-center gap-2 text-xs">
              <span className={pagamento.pendente ? 'font-medium text-warning' : 'text-muted-foreground'}>
                {pagamento.rotulo}
              </span>
              {atencao && (
                <span className="flex items-center gap-0.5 font-medium text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {a ? 'Atenção' : 'Sem ficha'}
                </span>
              )}
              {semImagem && (
                <span className="flex items-center gap-0.5 text-muted-foreground">
                  <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Sem foto
                </span>
              )}
            </div>
          </div>
          <ChevronDown
            className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onPresenca}
          disabled={salvando}
          aria-pressed={presente}
          aria-label={presente ? `Desmarcar presença de ${nome}` : `Marcar presença de ${nome}`}
          className={cn(
            'flex h-10 min-w-[104px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            presente
              ? 'bg-success text-success-foreground hover:bg-success/90'
              : 'border border-primary/40 text-primary hover:bg-primary/10'
          )}
        >
          {salvando ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : presente ? (
            <><Check className="h-4 w-4" aria-hidden="true" /> Presente</>
          ) : (
            'Chegou'
          )}
        </button>
      </div>

      {aberto && (
        <div id={detalhesId} className="space-y-3 border-t border-border/60 bg-muted/30 px-4 py-4 text-sm">
          {!a ? (
            <p className="font-medium text-destructive">Ficha de saúde não preenchida.</p>
          ) : (
            <>
              <Detalhe titulo="Saúde">
                {condicoes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {condicoes.map(c => (
                      <span key={c} className="rounded-full bg-destructive-subtle px-2.5 py-0.5 text-xs font-medium text-destructive-ink">
                        {c}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">Nada declarado</span>
                )}
                {a.transtorno_psiquiatrico && temTexto(a.transtorno_psiquiatrico_qual) && (
                  <p className="mt-1.5 text-foreground">Transtorno: {a.transtorno_psiquiatrico_qual}</p>
                )}
                {a.uso_antidepressivos && temTexto(a.tipo_antidepressivo) && (
                  <p className="mt-1 text-foreground">Antidepressivo: {a.tipo_antidepressivo}</p>
                )}
              </Detalhe>

              <Detalhe titulo="Medicamentos" icone={Pill}>
                {temTexto(a.uso_medicamentos) ? (
                  <span className="text-foreground">{a.uso_medicamentos}</span>
                ) : (
                  <span className="text-muted-foreground">Nenhum</span>
                )}
              </Detalhe>

              {temTexto(a.alergias) && (
                <Detalhe titulo="Alergias">
                  <span className="text-foreground">{a.alergias}</span>
                </Detalhe>
              )}

              {temTexto(a.restricao_alimentar) && (
                <Detalhe titulo="Restrição alimentar">
                  <span className="text-foreground">{a.restricao_alimentar}</span>
                </Detalhe>
              )}

              <Detalhe titulo="Imagem" icone={a.aceite_uso_imagem ? Camera : CameraOff}>
                {a.aceite_uso_imagem ? (
                  <span className="text-foreground">Autoriza fotos e vídeos</span>
                ) : (
                  <span className="font-medium text-warning">Não autoriza: não fotografar</span>
                )}
              </Detalhe>
            </>
          )}

          <p className="text-xs text-muted-foreground">
            Inscrição em {format(new Date(inscrito.data_inscricao), "d 'de' MMMM 'às' HH:mm", { locale: ptBR })}
          </p>
        </div>
      )}
    </li>
  );
};

function Detalhe({
  titulo,
  icone: Icone,
  children,
}: {
  titulo: string;
  icone?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        {Icone && <Icone className="h-3.5 w-3.5" aria-hidden="true" />}
        {titulo}
      </p>
      {children}
    </div>
  );
}

export default ListaPresentes;
