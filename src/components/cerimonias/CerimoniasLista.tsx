import { memo, useCallback } from 'react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, MapPin, Users, CheckCircle2, XCircle, Pencil, Trash2, CopyPlus, Lock, AlertCircle, FileText, Info, Bell, BellOff, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDateCurtoBR } from '@/lib/date-utils';
import { cn } from '@/lib/utils';
import { medicinaDoTexto } from '@/constants/medicinas';
import type { Cerimonia } from '@/types';
import type { GestaoCerimonia } from '@/hooks/queries/useGestaoCerimonias';

interface ListaEsperaInfo {
  cerimoniaId: string;
  posicao: number;
}

interface CerimoniasListaProps {
  cerimonias: Cerimonia[];
  minhasInscricoes?: string[];
  minhaListaEspera?: ListaEsperaInfo[];
  vagasInfo?: Record<string, { vagas_disponiveis: number; total_vagas: number | null; esgotado: boolean }>;
  hasAnamnese: boolean;
  isAdmin: boolean;
  loadingCerimoniaId?: string | null;
  onOpenPayment: (cerimonia: Cerimonia) => void;
  onCancelarInscricao: (cerimoniaId: string) => void;
  onEntrarListaEspera: (cerimoniaId: string) => void;
  onSairListaEspera: (cerimoniaId: string) => void;
  onEditCeremony: (cerimonia: Cerimonia) => void;
  onDeleteCeremony: (cerimoniaId: string) => void;
  onViewInfo: (cerimonia: Cerimonia) => void;
  /** Só para admin: números de gestão por cerimônia. */
  gestao?: Record<string, GestaoCerimonia>;
  onGerenciar?: (cerimonia: Cerimonia) => void;
  onDuplicar?: (cerimonia: Cerimonia) => void;
}

/** "14 de 20 inscritos · 3 sem pagar · 2 na espera", com o que pede ação em destaque. */
function ResumoGestao({ g, vagas }: { g: GestaoCerimonia; vagas: number | null }) {
  const partes: { texto: string; alerta?: boolean }[] = [
    { texto: vagas ? `${g.inscritos.length} de ${vagas} inscritos` : `${g.inscritos.length} inscritos` },
  ];
  if (g.semPagar) partes.push({ texto: `${g.semPagar} sem pagar`, alerta: true });
  if (g.semFicha) partes.push({ texto: `${g.semFicha} sem ficha`, alerta: true });
  if (g.naEspera) partes.push({ texto: `${g.naEspera} na espera` });
  return (
    <p className="mb-2.5 text-sm text-muted-foreground">
      {partes.map((p, i) => (
        <span key={p.texto}>
          {i > 0 && ' · '}
          <span className={cn(p.alerta && 'font-medium text-foreground')}>{p.texto}</span>
        </span>
      ))}
    </p>
  );
}

const CerimoniasLista: React.FC<CerimoniasListaProps> = ({
  cerimonias,
  minhasInscricoes = [],
  minhaListaEspera = [],
  vagasInfo = {},
  hasAnamnese,
  isAdmin,
  loadingCerimoniaId,
  onOpenPayment,
  onCancelarInscricao,
  onEntrarListaEspera,
  onSairListaEspera,
  onEditCeremony,
  onDeleteCeremony,
  onViewInfo,
  gestao,
  onGerenciar,
  onDuplicar,
}) => {
  const isUserInscrito = (cerimoniaId: string) => minhasInscricoes.includes(cerimoniaId);
  const isCerimoniaEsgotada = (cerimoniaId: string) => vagasInfo[cerimoniaId]?.esgotado ?? false;
  const getVagasDisponiveis = (cerimoniaId: string) => {
    const info = vagasInfo[cerimoniaId];
    if (!info || info.total_vagas === null) return null;
    return info.vagas_disponiveis;
  };
  const getPosicaoListaEspera = (cerimoniaId: string) => {
    const item = minhaListaEspera.find(le => le.cerimoniaId === cerimoniaId);
    return item?.posicao ?? null;
  };
  const isUltimasVagas = (cerimoniaId: string) => {
    const vagas = getVagasDisponiveis(cerimoniaId);
    return vagas !== null && vagas > 0 && vagas <= 5;
  };

  if (!cerimonias || cerimonias.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center">
        <img src="/ilustracoes/cerimonias.png" alt="" width={96} height={96} loading="lazy" className="h-24 w-24" />
        <p className="mt-4 text-base font-semibold text-foreground">Nenhuma cerimônia agendada</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          Novas datas aparecem aqui assim que forem abertas.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {cerimonias.map((cerimonia, index) => (
        <Card
          key={cerimonia.id}
          className="flex flex-col overflow-hidden rounded-2xl border-border/70 bg-card shadow-none content-auto"
        >
          {/* Foto inteira, sem o véu preto que a escurecia. O título saiu de
              cima da foto: agora fica legível sem sombra nenhuma. Sem foto,
              entra a fogueira da casa no lugar do cinza vazio. */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-primary/8">
            {cerimonia.banner_url ? (
              <img
                src={cerimonia.banner_url}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <img src="/ilustracoes/cerimonias.png" alt="" width={112} height={112} loading="lazy" className="h-28 w-28" />
              </div>
            )}

            <div className="absolute left-3 top-3 flex w-14 flex-col items-center rounded-xl bg-background/95 py-1.5 text-foreground shadow-sm">
              <span className="text-xl font-semibold leading-none tabular-nums">{Number(cerimonia.data.split('-')[2])}</span>
              <span className="mt-0.5 text-xs font-medium capitalize text-muted-foreground">
                {formatDateCurtoBR(cerimonia.data).split(' de ')[1]?.slice(0, 3)}
              </span>
            </div>

            <div className="absolute right-3 top-3 flex items-center gap-2">
              {/* Era "🔥 Últimas vagas!". A informação é útil e fica; o tom de
                  liquidação, não — a tela seguinte pede que a pessoa tenha
                  certeza antes de ocupar a vaga de outra. */}
              {isUltimasVagas(cerimonia.id) && (
                <Badge className="rounded-full border-none bg-warning px-2.5 py-1 text-xs font-semibold text-warning-foreground">
                  Poucas vagas
                </Badge>
              )}
              <button
                type="button"
                aria-label={`Detalhes de ${cerimonia.nome || 'cerimônia'}`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-background/95 shadow-sm transition-transform active:scale-95"
                onClick={(e) => { e.stopPropagation(); onViewInfo(cerimonia); }}
              >
                <Info className="h-4 w-4 text-primary" />
              </button>
            </div>
          </div>

          <CardHeader className="space-y-0 p-4 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* A etiqueta pega a cor da medicina que abre o texto. Era
                  `bg-primary/90` para todas: no único lugar do app em que a
                  pessoa escolhe entre medicinas, todas apareciam iguais. */}
              {cerimonia.medicina_principal && (
                <Badge
                  className={cn(
                    'rounded-full border-none px-2.5 py-0.5 text-xs font-medium',
                    medicinaDoTexto(cerimonia.medicina_principal)?.corBadge ??
                      'bg-primary text-primary-foreground'
                  )}
                >
                  {cerimonia.medicina_principal.trim()}
                </Badge>
              )}
              {cerimonia.inscricoes_abertas === false && (
                <Badge className="flex w-fit items-center gap-1 rounded-full border-none bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  <Lock className="h-3 w-3" aria-hidden="true" /> Inscrições fechadas
                </Badge>
              )}
              {isUserInscrito(cerimonia.id) && (
                <Badge className="flex w-fit items-center gap-1 rounded-full border-none bg-success-subtle px-2.5 py-0.5 text-xs text-success">
                  <CheckCircle2 className="h-3 w-3" /> Inscrito
                </Badge>
              )}
            </div>
            <h3 className="pt-2 text-lg font-semibold leading-snug text-foreground">
              {cerimonia.nome || 'Cerimônia'}
            </h3>
          </CardHeader>

          <CardContent className="flex-grow space-y-1.5 px-4 pb-4 pt-0">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{formatDateCurtoBR(cerimonia.data)} · {cerimonia.horario.slice(0, 5)}</span>
            </p>
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="leading-snug">{cerimonia.local}</span>
            </p>

            {cerimonia.descricao && (
              <p className="pt-1.5 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                {cerimonia.descricao}
              </p>
            )}

            {cerimonia.vagas && (
              <p className={cn(
                'flex items-center gap-2 pt-1.5 text-sm font-medium',
                isCerimoniaEsgotada(cerimonia.id) ? 'text-destructive' : 'text-foreground'
              )}>
                {isCerimoniaEsgotada(cerimonia.id) ? (
                  <><AlertCircle className="h-4 w-4" aria-hidden="true" /><span>Esgotado</span></>
                ) : (
                  <>
                    <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>
                      {getVagasDisponiveis(cerimonia.id) !== null
                        ? `${getVagasDisponiveis(cerimonia.id)} vagas disponíveis`
                        : `${cerimonia.vagas} vagas totais`}
                    </span>
                  </>
                )}
              </p>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-2 border-t border-border/60 p-4">
            {isUserInscrito(cerimonia.id) ? (
              <div className="w-full flex flex-col gap-2">
                <p className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-success-subtle text-sm font-semibold text-success">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Vaga garantida
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" className="h-10 w-full rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive">
                      <XCircle className="mr-2 h-4 w-4" /> Cancelar inscrição
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancelar sua inscrição?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Tem certeza que deseja cancelar sua participação nesta cerimônia? Sua vaga será liberada para outra pessoa.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Voltar</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onCancelarInscricao(cerimonia.id)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Sim, cancelar
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ) : cerimonia.inscricoes_abertas === false ? (
              <p className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-muted text-sm font-medium text-muted-foreground">
                <Lock className="h-4 w-4" aria-hidden="true" /> Inscrições fechadas
              </p>
            ) : isCerimoniaEsgotada(cerimonia.id) ? (
              <div className="w-full space-y-2">
                {getPosicaoListaEspera(cerimonia.id) ? (
                  <>
                    <div className="rounded-xl bg-warning-subtle p-3 text-center">
                      <p className="text-sm font-medium text-warning">
                        Você está na lista de espera
                      </p>
                      <p className="text-xs text-warning">
                        Posição: {getPosicaoListaEspera(cerimonia.id)}º lugar
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      className="w-full text-muted-foreground"
                      onClick={() => onSairListaEspera(cerimonia.id)}
                    >
                      <BellOff className="w-4 h-4 mr-2" /> Sair da lista
                    </Button>
                  </>
                ) : (
                  <>
                    <Button className="h-11 w-full rounded-xl bg-muted font-medium text-muted-foreground" disabled>
                      <AlertCircle className="mr-2 h-4 w-4" /> Vagas esgotadas
                    </Button>
                    {hasAnamnese && (
                      <Button
                        variant="outline"
                        className="h-11 w-full rounded-xl"
                        onClick={() => onEntrarListaEspera(cerimonia.id)}
                      >
                        <Bell className="w-4 h-4 mr-2" /> Entrar na lista de espera
                      </Button>
                    )}
                  </>
                )}
              </div>
            ) : !hasAnamnese ? (
              <div className="w-full space-y-2">
                <Button className="h-11 w-full rounded-xl bg-muted font-medium text-muted-foreground hover:bg-muted/80" onClick={() => onOpenPayment(cerimonia)}>
                  <FileText className="mr-2 h-4 w-4" /> Confirmar presença
                </Button>
                <p className="text-xs text-center text-warning flex items-center justify-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Preencha sua ficha de anamnese primeiro
                </p>
              </div>
            ) : (
              <Button
                className="h-11 w-full rounded-xl text-[15px] font-semibold"
                onClick={() => onOpenPayment(cerimonia)}
                disabled={loadingCerimoniaId === cerimonia.id}
              >
                {loadingCerimoniaId === cerimonia.id ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processando…</>
                ) : (
                  'Confirmar presença'
                )}
              </Button>
            )}

            {isAdmin && (
              <div className="mt-3 w-full border-t border-border/70 pt-3">
                {gestao?.[cerimonia.id] && (
                  <ResumoGestao g={gestao[cerimonia.id]} vagas={cerimonia.vagas} />
                )}
                <div className="flex items-center gap-1">
                <Button variant="outline" className="h-10 flex-1 rounded-xl" onClick={() => onGerenciar?.(cerimonia)}>
                  <Users className="mr-2 h-4 w-4" /> Gerenciar
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-xl text-muted-foreground hover:text-foreground"
                  aria-label="Editar cerimônia"
                  title="Editar cerimônia"
                  onClick={() => onEditCeremony(cerimonia)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {onDuplicar && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-xl text-muted-foreground hover:text-foreground"
                    aria-label="Duplicar cerimônia"
                    title="Duplicar cerimônia"
                    onClick={() => onDuplicar(cerimonia)}
                  >
                    <CopyPlus className="h-4 w-4" />
                  </Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 rounded-xl text-muted-foreground hover:bg-destructive-subtle hover:text-destructive"
                      aria-label="Excluir cerimônia"
                      title="Excluir cerimônia"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir esta cerimônia?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Esta ação não pode ser desfeita. Todas as inscrições associadas a esta cerimônia também serão removidas.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDeleteCeremony(cerimonia.id)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Sim, excluir
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                </div>
              </div>
            )}
          </CardFooter>
        </Card>
      ))}
    </div>
  );
};

export default memo(CerimoniasLista);
