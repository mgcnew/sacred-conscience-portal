import React, { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer';
import { Skeleton } from '@/components/ui/skeleton';
import { FilterChips } from '@/components/ui/filter-chips';
import { useIsMobile } from '@/hooks/useIsMobile';
import { Calendar, CheckCircle2, ChevronRight, PenLine, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import {
  useHistoricoInscricoes,
  useMeusDepoimentosAprovados,
  useHistoricoCerimoniasAdmin,
  useParticipantesCerimonia,
  type ParticipanteCerimonia,
} from '@/hooks/queries';
import { ROUTES } from '@/constants';
import { parseDateString } from '@/lib/date-utils';
import { cn } from '@/lib/utils';
import { medicinaDoTexto } from '@/constants/medicinas';
import type { Cerimonia } from '@/types';
import type { CerimoniaPassada } from '@/hooks/queries';
import { useConfirmarPresenca } from '@/hooks/queries/useConfirmacaoPresenca';
import { toast } from 'sonner';

interface CerimoniasHistoricoProps {
  userId?: string;
  onOpenPayment?: (cerimonia: Cerimonia) => void;
  isAdmin?: boolean;
  podeVerHistoricoCompleto?: boolean;
}

// ---------- helpers ----------

const FORMA_PAGAMENTO: Record<string, string> = {
  pix: 'Pix',
  dinheiro: 'No local',
  presencial: 'No local',
  cartao: 'Cartão',
  credito: 'Cartão',
  mercadopago: 'Mercado Pago',
};

function formaPagamento(forma: string | null): string | null {
  if (!forma) return null;
  return FORMA_PAGAMENTO[forma.toLowerCase()] ?? forma;
}

/** "Sábado · 22h" — a data cheia já está no selo ao lado. */
function diaEHora(data: string, horario?: string | null): string {
  const dia = format(parseDateString(data), 'EEEE', { locale: ptBR }).replace('-feira', '');
  const capitalizado = dia.charAt(0).toUpperCase() + dia.slice(1);
  if (!horario) return capitalizado;
  const [h, m] = horario.split(':');
  return `${capitalizado} · ${Number(h)}h${m && m !== '00' ? m : ''}`;
}

function nomeDaMedicina(texto: string | null): string | null {
  return medicinaDoTexto(texto)?.nome ?? texto?.trim() ?? null;
}

/** Agrupa por ano, do mais recente para o mais antigo, mantendo a ordem de cada grupo. */
function porAno<T>(itens: T[], dataDe: (item: T) => string): { ano: string; itens: T[] }[] {
  const grupos = new Map<string, T[]>();
  itens.forEach(item => {
    const ano = dataDe(item).slice(0, 4);
    grupos.set(ano, [...(grupos.get(ano) ?? []), item]);
  });
  return [...grupos.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([ano, itens]) => ({ ano, itens }));
}

/** Selo de data, o mesmo desenho da página inicial e dos cards da agenda. */
function SeloData({ data, apagado = false }: { data: string; apagado?: boolean }) {
  const d = parseDateString(data);
  return (
    <div
      className={cn(
        'flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl',
        apagado ? 'bg-muted text-foreground' : 'bg-primary/10 text-primary'
      )}
    >
      <span className="text-xl font-semibold leading-none tabular-nums">{d.getDate()}</span>
      <span className={cn('mt-0.5 text-xs font-medium capitalize', apagado ? 'text-muted-foreground' : 'text-primary/80')}>
        {format(d, 'MMM', { locale: ptBR }).replace('.', '')}
      </span>
    </div>
  );
}

/** Três números lado a lado, num cartão só, sem ícone colorido em cada um. */
function Resumo({ itens }: { itens: { valor: number | string; rotulo: string }[] }) {
  return (
    <div className="grid grid-cols-3 divide-x divide-border/70 rounded-2xl border border-border/70 bg-card py-4">
      {itens.map(item => (
        <div key={item.rotulo} className="px-2 text-center">
          <p className="text-2xl font-semibold tabular-nums leading-none text-foreground">{item.valor}</p>
          <p className="mt-1.5 text-xs text-muted-foreground">{item.rotulo}</p>
        </div>
      ))}
    </div>
  );
}

function Pilula({ tom, children }: { tom: 'sucesso' | 'aviso' | 'neutro'; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium',
        tom === 'sucesso' && 'bg-success-subtle text-success',
        tom === 'aviso' && 'bg-warning-subtle text-warning',
        tom === 'neutro' && 'bg-muted text-muted-foreground'
      )}
    >
      {children}
    </span>
  );
}

function ListaCarregando() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-[76px] w-full rounded-2xl" />
      {[0, 1, 2].map(i => (
        <Skeleton key={i} className="h-[84px] w-full rounded-2xl" />
      ))}
    </div>
  );
}

// ---------- Participantes de uma cerimônia (gaveta / janela) ----------

const ParticipantesConteudo: React.FC<{
  cerimonia: CerimoniaPassada | null;
  participantes: ParticipanteCerimonia[] | undefined;
  carregando: boolean;
}> = ({ cerimonia, participantes, carregando }) => {
  const ativos = participantes?.filter(p => !p.cancelada) ?? [];
  const cancelados = participantes?.filter(p => p.cancelada) ?? [];

  return (
    <div className="space-y-5">
      {cerimonia && (
        <div className="grid grid-cols-3 divide-x divide-border/70 rounded-xl bg-muted/60 py-3">
          {[
            { valor: cerimonia.total_inscritos, rotulo: 'Inscritos' },
            { valor: cerimonia.total_presentes, rotulo: 'Presentes' },
            { valor: cerimonia.total_pagos, rotulo: 'Pagos' },
          ].map(item => (
            <div key={item.rotulo} className="text-center">
              <p className="text-xl font-semibold tabular-nums text-foreground">{item.valor}</p>
              <p className="text-xs text-muted-foreground">{item.rotulo}</p>
            </div>
          ))}
        </div>
      )}

      {carregando ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      ) : !participantes || participantes.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Ninguém se inscreveu nesta cerimônia.
        </p>
      ) : (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-foreground">
            Participantes <span className="font-normal text-muted-foreground">{ativos.length}</span>
          </h3>
          <ul className="divide-y divide-border/60">
            {[...ativos, ...cancelados].map(p => (
              <li key={p.id} className={cn('flex items-center gap-3 py-3', p.cancelada && 'opacity-60')}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {p.profiles?.full_name?.charAt(0)?.toUpperCase() || '?'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-sm font-medium text-foreground', p.cancelada && 'line-through')}>
                    {p.profiles?.full_name || 'Sem nome'}
                  </p>
                  {formaPagamento(p.forma_pagamento) && (
                    <p className="text-xs text-muted-foreground">{formaPagamento(p.forma_pagamento)}</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  {p.cancelada ? (
                    <Pilula tom="neutro">Cancelou</Pilula>
                  ) : (
                    <>
                      {p.presenca_confirmada && <Pilula tom="sucesso">Presente</Pilula>}
                      {p.pago ? <Pilula tom="neutro">Pago</Pilula> : <Pilula tom="aviso">Não pagou</Pilula>}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// ---------- Visão da equipe ----------

const AdminHistorico: React.FC = () => {
  const isMobile = useIsMobile();
  const { data: cerimoniasPassadas, isLoading } = useHistoricoCerimoniasAdmin(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filtroMedicina, setFiltroMedicina] = useState('todas');

  const { data: participantes, isLoading: loadingParticipantes } = useParticipantesCerimonia(selectedId);

  const selecionada = useMemo(
    () => cerimoniasPassadas?.find(c => c.id === selectedId) ?? null,
    [cerimoniasPassadas, selectedId]
  );

  const filtrosMedicina = useMemo(() => {
    const contagem = new Map<string, number>();
    cerimoniasPassadas?.forEach(c => {
      const m = nomeDaMedicina(c.medicina_principal);
      if (m) contagem.set(m, (contagem.get(m) ?? 0) + 1);
    });
    return [...contagem.entries()].map(([value, count]) => ({ value, label: value, count }));
  }, [cerimoniasPassadas]);

  const filtradas = useMemo(() => {
    if (!cerimoniasPassadas) return [];
    if (filtroMedicina === 'todas') return cerimoniasPassadas;
    return cerimoniasPassadas.filter(c => nomeDaMedicina(c.medicina_principal) === filtroMedicina);
  }, [cerimoniasPassadas, filtroMedicina]);

  const resumo = useMemo(() => {
    const lista = cerimoniasPassadas ?? [];
    const pessoas = new Set(
      lista.flatMap(c => c.inscricoes.filter(i => !i.cancelada).map(i => i.user_id))
    ).size;
    return [
      { valor: lista.length, rotulo: lista.length === 1 ? 'Cerimônia' : 'Cerimônias' },
      { valor: lista.reduce((acc, c) => acc + c.total_presentes, 0), rotulo: 'Presenças' },
      { valor: pessoas, rotulo: pessoas === 1 ? 'Pessoa' : 'Pessoas' },
    ];
  }, [cerimoniasPassadas]);

  if (isLoading) return <ListaCarregando />;

  if (!cerimoniasPassadas || cerimoniasPassadas.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center">
        <img src="/ilustracoes/cerimonias.png" alt="" width={80} height={80} loading="lazy" className="h-20 w-20" />
        <p className="mt-3 text-[15px] font-semibold text-foreground">Nenhuma cerimônia realizada ainda</p>
        <p className="mt-1 text-sm text-muted-foreground">Elas aparecem aqui depois da data.</p>
      </div>
    );
  }

  const titulo = selecionada?.nome || 'Cerimônia';
  const subtitulo = selecionada
    ? `${format(parseDateString(selecionada.data), "d 'de' MMMM 'de' yyyy", { locale: ptBR })} · ${selecionada.local}`
    : '';

  return (
    <div className="space-y-5">
      <Resumo itens={resumo} />

      {filtrosMedicina.length > 1 && (
        <FilterChips
          label="Filtrar por medicina"
          value={filtroMedicina}
          onChange={setFiltroMedicina}
          options={[{ value: 'todas', label: 'Todas', count: cerimoniasPassadas.length }, ...filtrosMedicina]}
        />
      )}

      {/* Agrupado por ano no lugar do antigo filtro de ano: a pessoa rola e
          vê onde um ano termina, sem precisar abrir uma caixa de seleção. */}
      {porAno(filtradas, c => c.data).map(grupo => (
        <section key={grupo.ano} className="space-y-2.5">
          <h3 className="text-sm font-semibold text-muted-foreground">{grupo.ano}</h3>
          {grupo.itens.map(cerimonia => (
            <AdminCerimoniaCard
              key={cerimonia.id}
              cerimonia={cerimonia}
              onSelect={() => setSelectedId(cerimonia.id)}
            />
          ))}
        </section>
      ))}

      {isMobile ? (
        <Drawer open={!!selectedId} onOpenChange={open => !open && setSelectedId(null)}>
          <DrawerContent className="flex flex-col">
            <DrawerHeader className="shrink-0 text-left">
              <DrawerTitle>{titulo}</DrawerTitle>
              <DrawerDescription>{subtitulo}</DrawerDescription>
            </DrawerHeader>
            <div className="flex-1 overflow-y-auto px-4 pb-6">
              <ParticipantesConteudo cerimonia={selecionada} participantes={participantes} carregando={loadingParticipantes} />
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={!!selectedId} onOpenChange={open => !open && setSelectedId(null)}>
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{titulo}</DialogTitle>
              <DialogDescription>{subtitulo}</DialogDescription>
            </DialogHeader>
            <ParticipantesConteudo cerimonia={selecionada} participantes={participantes} carregando={loadingParticipantes} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

const AdminCerimoniaCard: React.FC<{ cerimonia: CerimoniaPassada; onSelect: () => void }> = ({
  cerimonia,
  onSelect,
}) => {
  const medicina = nomeDaMedicina(cerimonia.medicina_principal);
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 text-left transition-colors hover:bg-muted/50 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <SeloData data={cerimonia.data} apagado />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-foreground">{cerimonia.nome || 'Cerimônia'}</p>
        {medicina && <p className="truncate text-xs text-muted-foreground">{medicina}</p>}
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{cerimonia.total_presentes}</span>
          {' de '}
          <span className="tabular-nums">{cerimonia.total_inscritos}</span> presentes
          {cerimonia.total_inscritos - cerimonia.total_pagos > 0 && (
            <span className="text-warning"> · {cerimonia.total_inscritos - cerimonia.total_pagos} sem pagar</span>
          )}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
};

// ---------- Visão de quem participa ----------

const UserHistorico: React.FC<{
  userId?: string;
  onOpenPayment?: (cerimonia: Cerimonia) => void;
}> = ({ userId, onOpenPayment }) => {
  const { data: inscricoes, isLoading } = useHistoricoInscricoes(userId);
  const { data: depoimentosAprovados } = useMeusDepoimentosAprovados(userId);
  const confirmarPresenca = useConfirmarPresenca();

  // A confirmação de presença acontece antes da cerimônia: não é hora de
  // perguntar como foi. O convite para partilhar vem depois, pelo
  // ConvitePartilhaModal e pelo push das 22h, que respeitam a recusa.
  const handleConfirmarPresenca = (inscricaoId: string) => {
    confirmarPresenca.mutate(inscricaoId, {
      onSuccess: () => {
        toast.success('Presença confirmada', { description: 'Te esperamos na cerimônia.' });
      },
    });
  };

  const { passadas, futuras } = useMemo(() => {
    if (!inscricoes) return { passadas: [], futuras: [] };
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return {
      passadas: inscricoes.filter(i => parseDateString(i.cerimonias.data) < hoje),
      futuras: inscricoes.filter(i => parseDateString(i.cerimonias.data) >= hoje),
    };
  }, [inscricoes]);

  const resumo = useMemo(() => {
    const medicinas = new Set(
      passadas.map(i => nomeDaMedicina(i.cerimonias.medicina_principal)).filter(Boolean)
    );
    const primeira = passadas.length > 0 ? passadas[passadas.length - 1].cerimonias.data : null;
    const desde = primeira ? format(parseDateString(primeira), 'MMM/yy', { locale: ptBR }) : '-';
    return [
      { valor: passadas.length, rotulo: passadas.length === 1 ? 'Cerimônia' : 'Cerimônias' },
      { valor: medicinas.size, rotulo: medicinas.size === 1 ? 'Medicina' : 'Medicinas' },
      { valor: desde.charAt(0).toUpperCase() + desde.slice(1), rotulo: 'Desde' },
    ];
  }, [passadas]);

  const comPartilha = useMemo(
    () => new Set(depoimentosAprovados?.filter(d => d.cerimonia_id).map(d => d.cerimonia_id) ?? []),
    [depoimentosAprovados]
  );

  if (isLoading) return <ListaCarregando />;

  const gruposPassadas = porAno(passadas, i => i.cerimonias.data);
  const variosAnos = gruposPassadas.length > 1;

  return (
    <div className="space-y-8">
      {passadas.length > 0 && <Resumo itens={resumo} />}

      {futuras.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Suas próximas cerimônias</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {futuras.map(inscricao => (
              <div key={inscricao.id} className="rounded-2xl border border-border/70 bg-card p-4">
                <div className="flex items-start gap-3">
                  <SeloData data={inscricao.cerimonias.data} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">
                      {inscricao.cerimonias.nome || 'Cerimônia'}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {diaEHora(inscricao.cerimonias.data, inscricao.cerimonias.horario)}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">{inscricao.cerimonias.local}</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {!inscricao.pago && onOpenPayment ? (
                    <Button
                      className="h-9 rounded-full px-4"
                      onClick={() => onOpenPayment(inscricao.cerimonias as unknown as Cerimonia)}
                    >
                      Pagar agora
                    </Button>
                  ) : inscricao.presenca_confirmada ? (
                    <p className="flex items-center gap-1.5 text-sm font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Presença confirmada
                    </p>
                  ) : (
                    <Button
                      variant="outline"
                      className="h-9 rounded-full px-4"
                      onClick={() => handleConfirmarPresenca(inscricao.id)}
                      disabled={confirmarPresenca.isPending}
                    >
                      Confirmar presença
                    </Button>
                  )}
                  {!inscricao.pago && <Pilula tom="aviso">Pagamento pendente</Pilula>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Cerimônias de que você participou</h2>

        {passadas.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center">
            <img src="/ilustracoes/medicinas.png" alt="" width={96} height={96} loading="lazy" className="h-24 w-24" />
            <p className="mt-4 text-base font-semibold text-foreground">Sua caminhada começa aqui</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              As cerimônias de que você participar vão aparecer nesta lista.
            </p>
            <Link to={ROUTES.CERIMONIAS} className="mt-5">
              <Button className="h-11 rounded-xl px-5">
                <Calendar className="mr-2 h-4 w-4" />
                Ver próximas cerimônias
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {gruposPassadas.map(grupo => (
              <div key={grupo.ano} className="space-y-2.5">
                {variosAnos && <h3 className="text-sm font-semibold text-muted-foreground">{grupo.ano}</h3>}
                {grupo.itens.map(inscricao => {
                  const medicina = nomeDaMedicina(inscricao.cerimonias.medicina_principal);
                  const jaPartilhou = comPartilha.has(inscricao.cerimonia_id);
                  return (
                    <div key={inscricao.id} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-3">
                      <SeloData data={inscricao.cerimonias.data} apagado />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-foreground">
                          {inscricao.cerimonias.nome || 'Cerimônia'}
                        </p>
                        {medicina && <p className="truncate text-xs text-muted-foreground">{medicina}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          {inscricao.presenca_confirmada && (
                            <span className="flex items-center gap-1 text-xs font-medium text-success">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Presente
                            </span>
                          )}
                          {!inscricao.pago && <Pilula tom="aviso">Pagamento pendente</Pilula>}
                          {jaPartilhou ? (
                            <Link to={ROUTES.PARTILHAS} className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Ver minha partilha
                            </Link>
                          ) : inscricao.pago ? (
                            <Link
                              to={`${ROUTES.PARTILHAS}?cerimonia=${inscricao.cerimonia_id}`}
                              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> Escrever partilha
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </section>

      {depoimentosAprovados && depoimentosAprovados.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Suas partilhas publicadas</h2>
          <div className="space-y-3">
            {depoimentosAprovados.map(depoimento => (
              <div key={depoimento.id} className="rounded-2xl border border-border/70 bg-card p-4">
                <p className="text-[15px] leading-relaxed text-foreground">{depoimento.texto}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(depoimento.created_at), "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
                  </span>
                  <Pilula tom="sucesso">Publicada</Pilula>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

// ---------- Componente principal ----------

const CerimoniasHistorico: React.FC<CerimoniasHistoricoProps> = ({
  userId,
  onOpenPayment,
  isAdmin = false,
  podeVerHistoricoCompleto = false,
}) => {
  if (isAdmin || podeVerHistoricoCompleto) return <AdminHistorico />;
  return <UserHistorico userId={userId} onOpenPayment={onOpenPayment} />;
};

export default CerimoniasHistorico;
