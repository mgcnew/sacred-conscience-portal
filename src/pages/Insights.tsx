import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { FilterChips } from '@/components/ui/filter-chips';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Pencil, Trash2, Eye, Share2, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  useJornadaStats,
  useTimelineCerimonias,
  useDiarioEntradas,
  useCreateDiarioEntrada,
  useUpdateDiarioEntrada,
  useDeleteDiarioEntrada,
} from '@/hooks/queries/useInsights';
import { useIsMobile } from '@/hooks/use-mobile';
import type { DiarioEntrada, HumorType } from '@/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { PageHeader, PageContainer, EstadoVazio } from '@/components/shared';
import { ROUTES } from '@/constants';

// -------------------------------------------------------
// Constantes e utilitários
// -------------------------------------------------------

/** Estados do diário. A cor vai num ponto ao lado do nome, nunca num emoji. */
const HUMOR_OPTIONS: { value: HumorType; label: string; ponto: string; pilula: string }[] = [
  { value: 'ótimo', label: 'Ótimo', ponto: 'bg-success', pilula: 'bg-success-subtle text-success' },
  { value: 'bem', label: 'Bem', ponto: 'bg-info', pilula: 'bg-info-subtle text-info' },
  { value: 'neutro', label: 'Neutro', ponto: 'bg-muted-foreground', pilula: 'bg-muted text-muted-foreground' },
  { value: 'difícil', label: 'Difícil', ponto: 'bg-warning', pilula: 'bg-warning-subtle text-warning' },
  { value: 'intenso', label: 'Intenso', ponto: 'bg-river', pilula: 'bg-river/10 text-river' },
];

function getHumorOption(humor: HumorType | null) {
  return HUMOR_OPTIONS.find((h) => h.value === humor) ?? null;
}

function formatDate(dateStr: string) {
  try {
    return format(parseISO(dateStr), "d 'de' MMMM 'de' yyyy", { locale: ptBR });
  } catch {
    return dateStr;
  }
}

function formatDateShort(dateStr: string) {
  try {
    return format(parseISO(dateStr), 'MMM yyyy', { locale: ptBR });
  } catch {
    return dateStr;
  }
}

const PILULA = 'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium';

// -------------------------------------------------------
// Janela: Dialog no computador, gaveta no celular
// -------------------------------------------------------

function Janela({
  open,
  onOpenChange,
  titulo,
  descricao,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  descricao?: string;
  children: React.ReactNode;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-xl font-semibold">{titulo}</DrawerTitle>
            {descricao && <DrawerDescription>{descricao}</DrawerDescription>}
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-6">{children}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descricao && <DialogDescription>{descricao}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function ConfirmarRemocao({
  open,
  onOpenChange,
  titulo,
  onConfirmar,
  removendo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  onConfirmar: () => void;
  removendo: boolean;
}) {
  return (
    <Janela open={open} onOpenChange={onOpenChange} titulo={titulo} descricao="Esta ação não pode ser desfeita.">
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="outline" className="h-11 rounded-xl" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button variant="destructive" className="h-11 rounded-xl" onClick={onConfirmar} disabled={removendo}>
          {removendo ? 'Removendo...' : 'Remover'}
        </Button>
      </div>
    </Janela>
  );
}

// -------------------------------------------------------
// Resumo
// -------------------------------------------------------

function Resumo({ itens }: { itens: { valor: string | number; rotulo: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-y-4 rounded-2xl border border-border/70 bg-card p-4 sm:grid-cols-4">
      {itens.map((item) => (
        <div key={item.rotulo} className="px-1">
          <p className="font-display text-2xl font-semibold capitalize leading-none text-foreground">{item.valor}</p>
          <p className="mt-1.5 text-xs text-muted-foreground">{item.rotulo}</p>
        </div>
      ))}
    </div>
  );
}

// -------------------------------------------------------
// DiárioForm (criar / editar)
// -------------------------------------------------------

interface DiarioFormProps {
  userId: string;
  entry?: DiarioEntrada;
  onClose: () => void;
}

function DiarioForm({ userId, entry, onClose }: DiarioFormProps) {
  const [conteudo, setConteudo] = useState(entry?.conteudo ?? '');
  const [humor, setHumor] = useState<HumorType | null>(entry?.humor ?? null);

  const create = useCreateDiarioEntrada();
  const update = useUpdateDiarioEntrada();
  const isLoading = create.isPending || update.isPending;

  const handleSave = async () => {
    if (!conteudo.trim()) {
      toast.error('Escreva algo antes de salvar.');
      return;
    }

    if (entry) {
      await update.mutateAsync({ id: entry.id, userId, conteudo, humor });
      toast.success('Entrada atualizada.');
    } else {
      await create.mutateAsync({
        userId,
        conteudo,
        humor,
        data: new Date().toISOString().split('T')[0],
      });
      toast.success('Entrada criada.');
    }
    onClose();
  };

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Como você está?">
        <p className="mb-2 text-sm font-medium text-foreground">Como você está?</p>
        <div className="flex flex-wrap gap-2">
          {HUMOR_OPTIONS.map((h) => {
            const ativo = humor === h.value;
            return (
              <button
                key={h.value}
                type="button"
                aria-pressed={ativo}
                onClick={() => setHumor(ativo ? null : h.value)}
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors',
                  ativo
                    ? cn(h.pilula, 'border-transparent')
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <span className={cn('h-2 w-2 rounded-full', h.ponto)} aria-hidden="true" />
                {h.label}
              </button>
            );
          })}
        </div>
      </div>

      <Textarea
        aria-label="O que você quer registrar"
        placeholder="Como foi sua experiência? O que sente agora? Escreva livremente..."
        className="min-h-[160px] resize-none rounded-xl text-base"
        value={conteudo}
        onChange={(e) => setConteudo(e.target.value)}
      />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isLoading}>
          Cancelar
        </Button>
        <Button className="h-11 rounded-xl" onClick={handleSave} disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {entry ? 'Salvar alterações' : 'Salvar'}
        </Button>
      </div>
    </div>
  );
}

// -------------------------------------------------------
// Entradas do diário
// -------------------------------------------------------

function BotaoIcone({ rotulo, onClick, children, perigo }: {
  rotulo: string;
  onClick: () => void;
  children: React.ReactNode;
  perigo?: boolean;
}) {
  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
      className={cn(
        'h-9 w-9 shrink-0 rounded-full text-muted-foreground',
        perigo ? 'hover:bg-destructive-subtle hover:text-destructive' : 'hover:text-foreground'
      )}
    >
      {children}
    </Button>
  );
}

function EntradaGuardiaoCard({ entry, userId }: { entry: DiarioEntrada; userId: string }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteEntry = useDeleteDiarioEntrada();

  const handleDelete = async () => {
    await deleteEntry.mutateAsync({ id: entry.id, userId });
    toast.success('Entrada removida.');
    setConfirmDelete(false);
  };

  // A conversa é gravada com marcadores de quem falou; aqui eles viram rótulos.
  const blocos = entry.conteudo.split('\n\n─────\n\n');

  return (
    <article className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn(PILULA, 'bg-sacred-gold/15 text-sacred-gold-ink')}>
            <Eye className="h-3 w-3" aria-hidden="true" />
            Guardião das Visões
          </span>
          <span className="text-xs text-muted-foreground">{formatDate(entry.data)}</span>
        </div>
        <BotaoIcone rotulo="Remover visão" onClick={() => setConfirmDelete(true)} perigo>
          <Trash2 className="h-4 w-4" />
        </BotaoIcone>
      </div>

      <div className="space-y-2">
        {blocos.map((bloco, i) => {
          const isGuardiao = bloco.startsWith('🌿 Guardião:');
          const texto = bloco.replace(/^(🧑 Você:|🌿 Guardião:)\n/, '');
          return (
            <div
              key={i}
              className={cn(
                'rounded-xl px-3 py-2.5 text-sm leading-relaxed',
                isGuardiao ? 'bg-sacred-gold/10 text-foreground' : 'bg-muted/60 text-foreground'
              )}
            >
              <p className={cn('mb-1 text-xs font-semibold', isGuardiao ? 'text-sacred-gold-ink' : 'text-muted-foreground')}>
                {isGuardiao ? 'Guardião' : 'Você'}
              </p>
              <p className="whitespace-pre-wrap">{texto}</p>
            </div>
          );
        })}
      </div>

      <ConfirmarRemocao
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        titulo="Remover visão do diário?"
        onConfirmar={handleDelete}
        removendo={deleteEntry.isPending}
      />
    </article>
  );
}

function EntradaCard({ entry, userId }: { entry: DiarioEntrada; userId: string }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteEntry = useDeleteDiarioEntrada();
  const humOpt = getHumorOption(entry.humor);

  if (entry.tipo === 'guardiao') {
    return <EntradaGuardiaoCard entry={entry} userId={userId} />;
  }

  const handleDelete = async () => {
    await deleteEntry.mutateAsync({ id: entry.id, userId });
    toast.success('Entrada removida.');
    setConfirmDelete(false);
  };

  return (
    <article className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 pt-1.5">
          <span className="text-xs text-muted-foreground">{formatDate(entry.data)}</span>
          {humOpt && (
            <span className={cn(PILULA, humOpt.pilula)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', humOpt.ponto)} aria-hidden="true" />
              {humOpt.label}
            </span>
          )}
          {entry.cerimonias?.nome && (
            <span className={cn(PILULA, 'bg-primary/10 text-primary')}>{entry.cerimonias.nome}</span>
          )}
        </div>
        <div className="-mr-1 flex shrink-0">
          <BotaoIcone rotulo="Editar entrada" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" />
          </BotaoIcone>
          <BotaoIcone rotulo="Remover entrada" onClick={() => setConfirmDelete(true)} perigo>
            <Trash2 className="h-4 w-4" />
          </BotaoIcone>
        </div>
      </div>

      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{entry.conteudo}</p>

      <Janela open={editing} onOpenChange={setEditing} titulo="Editar entrada">
        <DiarioForm userId={userId} entry={entry} onClose={() => setEditing(false)} />
      </Janela>

      <ConfirmarRemocao
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        titulo="Remover entrada?"
        onConfirmar={handleDelete}
        removendo={deleteEntry.isPending}
      />
    </article>
  );
}

// -------------------------------------------------------
// Página principal
// -------------------------------------------------------

const Insights: React.FC = () => {
  const { user } = useAuth();
  const [newEntryOpen, setNewEntryOpen] = useState(false);
  const [tipoFilter, setTipoFilter] = useState<'todos' | 'diario' | 'guardiao'>('todos');
  const [diarioFilter, setDiarioFilter] = useState<'todos' | HumorType>('todos');

  const { data: stats, isLoading: loadingStats } = useJornadaStats(user?.id);
  const { data: timeline, isLoading: loadingTimeline } = useTimelineCerimonias(user?.id);
  const { data: entradas, isLoading: loadingDiario } = useDiarioEntradas(user?.id);

  const todas = entradas ?? [];
  const entradasPorTipo = tipoFilter === 'todos' ? todas : todas.filter((e) => e.tipo === tipoFilter);
  const entradasFiltradas = diarioFilter === 'todos'
    ? entradasPorTipo
    : entradasPorTipo.filter((e) => e.humor === diarioFilter);

  const temGuardiao = todas.some((e) => e.tipo === 'guardiao');
  const filtrosTipo = [
    { value: 'todos', label: 'Todos', count: todas.length },
    { value: 'diario', label: 'Diário', count: todas.filter((e) => e.tipo === 'diario').length },
    { value: 'guardiao', label: 'Guardião', count: todas.filter((e) => e.tipo === 'guardiao').length },
  ];

  const compartilharDiario = async () => {
    const texto = `📓 *Diário Pessoal — Consciência Divinal*\n\nVocê sabia que no app Consciência Divinal temos um diário pessoal e completamente privado?\n\nÉ um espaço só seu — ninguém além de você tem acesso ao que escreve.\n\nLá você pode registrar intenções, reflexões e tudo que deseja meditar e levar para a próxima cerimônia. Uma forma de chegar mais preparado(a) e presente.\n\nVenha trilhar sua jornada conosco 🌿`;
    const url = `${window.location.origin}/insights`;
    if (navigator.share) {
      try { await navigator.share({ title: 'Diário Pessoal — Consciência Divinal', text: texto, url }); } catch { /* cancelado */ }
    } else {
      await navigator.clipboard.writeText(`${texto}\n\n${url}`);
      toast.success('Texto copiado!');
    }
  };

  const limparFiltros = () => {
    setTipoFilter('todos');
    setDiarioFilter('todos');
  };

  return (
    <PageContainer maxWidth="sm">
      <PageHeader
        illustration="medicinas"
        title="Minha Jornada"
        description="Sua história com as medicinas sagradas."
      />

      <div className="space-y-10">
        {/* ── Resumo ── */}
        <section aria-labelledby="titulo-resumo">
          <h2 id="titulo-resumo" className="sr-only">Resumo</h2>
          {loadingStats ? (
            <Skeleton className="h-[148px] w-full rounded-2xl sm:h-[84px]" />
          ) : (
            <Resumo
              itens={[
                { valor: stats?.totalCerimonias ?? 0, rotulo: 'Cerimônias com presença' },
                { valor: stats?.medicinasExperimentadas.length ?? 0, rotulo: 'Medicinas' },
                { valor: stats?.primeiraCerimonia ? formatDateShort(stats.primeiraCerimonia) : '—', rotulo: 'Primeira cerimônia' },
                { valor: todas.length, rotulo: 'Registros no diário' },
              ]}
            />
          )}
          {stats?.medicinasExperimentadas.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.medicinasExperimentadas.map((m) => (
                <span key={m} className={cn(PILULA, 'bg-primary/10 text-primary')}>{m}</span>
              ))}
            </div>
          ) : null}
        </section>

        {/* ── Linha do tempo ── */}
        <section aria-labelledby="titulo-cerimonias">
          <h2 id="titulo-cerimonias" className="mb-4 text-lg font-semibold text-foreground">Suas cerimônias</h2>
          {loadingTimeline ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
            </div>
          ) : !timeline?.length ? (
            <EstadoVazio
              ilustracao="cerimonias"
              titulo="Nenhuma cerimônia ainda"
              descricao="Quando você participar de uma cerimônia, ela aparece aqui."
            >
              <Button asChild variant="outline" className="h-11 rounded-xl px-5">
                <Link to={ROUTES.CERIMONIAS}>Ver a agenda</Link>
              </Button>
            </EstadoVazio>
          ) : (
            <ol className="relative">
              {/* Linha vertical que liga as cerimônias */}
              <span className="absolute bottom-3 left-[5px] top-3 w-px bg-border" aria-hidden="true" />
              {timeline.map((inscricao) => {
                const isPresente = inscricao.presenca_confirmada;
                const cer = inscricao.cerimonias;
                return (
                  <li key={inscricao.id} className="relative flex gap-4 pb-3 last:pb-0">
                    <span
                      className={cn(
                        'relative z-10 mt-5 h-[11px] w-[11px] shrink-0 rounded-full border-2',
                        isPresente ? 'border-primary bg-primary' : 'border-border bg-background'
                      )}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {cer?.nome || cer?.medicina_principal || 'Cerimônia'}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {[cer?.nome ? cer?.medicina_principal : null, cer?.data ? formatDate(cer.data) : null]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </p>
                      </div>
                      <span
                        className={cn(
                          PILULA,
                          'shrink-0',
                          isPresente ? 'bg-success-subtle text-success' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {isPresente ? 'Presente' : 'Inscrito'}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* ── Diário ── */}
        <section aria-labelledby="titulo-diario">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="titulo-diario" className="text-lg font-semibold text-foreground">Diário pessoal</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Só você vê o que escreve aqui.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <BotaoIcone rotulo="Compartilhar o diário" onClick={compartilharDiario}>
                <Share2 className="h-4 w-4" />
              </BotaoIcone>
              <Button className="h-10 rounded-xl px-4" onClick={() => setNewEntryOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Nova entrada
              </Button>
            </div>
          </div>

          {todas.length > 0 && (
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {temGuardiao ? (
                <FilterChips
                  label="Filtrar por tipo"
                  options={filtrosTipo}
                  value={tipoFilter}
                  onChange={(v) => { setTipoFilter(v as typeof tipoFilter); setDiarioFilter('todos'); }}
                />
              ) : <span className="hidden sm:block" />}
              {tipoFilter !== 'guardiao' && (
                <Select value={diarioFilter} onValueChange={(v) => setDiarioFilter(v as typeof diarioFilter)}>
                  <SelectTrigger className="h-10 w-full rounded-xl sm:w-48" aria-label="Filtrar por estado">
                    <SelectValue placeholder="Filtrar por estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os estados</SelectItem>
                    {HUMOR_OPTIONS.map((h) => (
                      <SelectItem key={h.value} value={h.value}>{h.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {loadingDiario ? (
            <div className="space-y-3">
              {[1, 2].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
            </div>
          ) : todas.length === 0 ? (
            <EstadoVazio
              ilustracao="estudos"
              titulo="Seu diário está vazio"
              descricao="Registre intenções e reflexões para levar à próxima cerimônia."
            >
              <Button className="h-11 rounded-xl px-5" onClick={() => setNewEntryOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Escrever a primeira
              </Button>
            </EstadoVazio>
          ) : !entradasFiltradas.length ? (
            <div className="rounded-2xl border border-border/70 bg-card px-6 py-8 text-center">
              <p className="text-sm font-semibold text-foreground">Nenhuma entrada com esse filtro</p>
              <Button variant="outline" className="mt-4 h-10 rounded-xl px-4" onClick={limparFiltros}>
                Ver todas
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {entradasFiltradas.map((e) => (
                user && <EntradaCard key={e.id} entry={e} userId={user.id} />
              ))}
            </div>
          )}
        </section>
      </div>

      <Janela
        open={newEntryOpen}
        onOpenChange={setNewEntryOpen}
        titulo="Nova entrada no diário"
        descricao="Só você vê o que escreve aqui."
      >
        {user && <DiarioForm userId={user.id} onClose={() => setNewEntryOpen(false)} />}
      </Janela>
    </PageContainer>
  );
};

export default Insights;
