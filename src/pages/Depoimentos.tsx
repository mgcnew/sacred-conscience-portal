import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { useIsMobile } from '@/hooks/use-mobile';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
    PenLine,
    Clock,
    CheckCircle2,
    Loader2,
    Instagram,
    MessageCircle,
    User,
    ShieldCheck,
    XCircle,
    AlertTriangle,
} from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { PageHeader, PageContainer } from '@/components/shared';
import { toast } from 'sonner';
import { TOAST_MESSAGES } from '@/constants/messages';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatDateBR } from '@/lib/date-utils';
import { cn } from '@/lib/utils';
import {
    useDepoimentosInfinito,
    useCerimoniasSelect,
    useMeusDepoimentosPendentes,
    useDepoimentosPendentes,
    useRoles,
    useUserRoles,
    getUserRoleFromData
} from '@/hooks/queries';
import FadeIn from '@/components/ui/FadeIn';

// Cartão de uma partilha publicada
const TestimonialCard = ({
    depoimento,
    user,
    canShareAll,
    index,
    isNew = false
}: {
    depoimento: any;
    user: any;
    canShareAll: boolean;
    index: number;
    isNew?: boolean;
}) => {
    const nome = depoimento.profiles?.full_name || 'Anônimo';
    const podeCompartilhar = canShareAll || depoimento.user_id === user?.id;
    const cerimonia = depoimento.cerimonias
        ? depoimento.cerimonias.nome || depoimento.cerimonias.medicina_principal
        : null;

    return (
        <div
            className={cn(
                'mb-4 md:mb-6',
                isNew && 'animate-in fade-in slide-in-from-bottom-4 duration-500'
            )}
            style={{ animationDelay: isNew ? `${(index % 10) * 50}ms` : undefined }}
        >
            <article className="rounded-2xl border border-border/70 bg-card p-5">
                <p className="whitespace-pre-wrap font-body text-base leading-relaxed text-foreground">
                    {depoimento.texto}
                </p>

                {(cerimonia || depoimento.autoriza_instagram) && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        {cerimonia && (
                            <span className="inline-flex h-6 items-center rounded-full bg-primary/10 px-2.5 text-xs font-medium text-primary">
                                {cerimonia}
                            </span>
                        )}
                        {depoimento.autoriza_instagram && (
                            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground">
                                <Instagram className="h-3 w-3" aria-hidden="true" />
                                Instagram
                            </span>
                        )}
                    </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="h-10 w-10">
                            <AvatarImage src={depoimento.profiles?.avatar_url || undefined} alt="" />
                            <AvatarFallback className="bg-primary/10 font-medium text-primary">
                                {depoimento.profiles?.full_name?.charAt(0).toUpperCase() || <User className="h-4 w-4" />}
                            </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{nome}</p>
                            <p className="text-xs text-muted-foreground">
                                {format(new Date(depoimento.created_at), "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
                            </p>
                        </div>
                    </div>

                    {podeCompartilhar && (
                        <div className="flex shrink-0 items-center gap-1">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground"
                                aria-label="Compartilhar no WhatsApp"
                                title="Compartilhar no WhatsApp"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const shareText = `"${depoimento.texto}"\n\n- ${nome}\n\n🌿 Templo Xamânico Consciência Divinal`;
                                    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
                                }}
                            >
                                <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground"
                                aria-label="Copiar texto para o Instagram"
                                title="Copiar texto para o Instagram"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const shareText = `"${depoimento.texto}"\n\n- ${nome}\n\n🌿 @temploxamaniconscienciadivinal`;
                                    navigator.clipboard.writeText(shareText);
                                    toast.success('Texto copiado!', {
                                        description: 'Cole no Instagram para compartilhar.',
                                    });
                                }}
                            >
                                <Instagram className="h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </div>
            </article>
        </div>
    );
};

// Janela para escrever uma partilha
function ShareExperienceModal({
    isOpen,
    onClose,
    isMobile,
    cerimonias,
    cerimoniaId,
    setCerimoniaId,
    texto,
    setTexto,
    autorizaInstagram,
    setAutorizaInstagram,
    handleSubmit,
    isPending,
}: {
    isOpen: boolean;
    onClose: () => void;
    isMobile: boolean;
    cerimonias: { id: string; nome: string | null; medicina_principal: string; data: string }[] | undefined;
    cerimoniaId: string;
    setCerimoniaId: (value: string) => void;
    texto: string;
    setTexto: (value: string) => void;
    autorizaInstagram: boolean;
    setAutorizaInstagram: (value: boolean) => void;
    handleSubmit: (e: React.FormEvent) => void;
    isPending: boolean;
}) {
    const titulo = 'Compartilhe sua experiência';
    const descricao = 'Sua partilha será revisada antes de ser publicada.';

    const formContent = (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
                <Label htmlFor="cerimonia">Relacionado a qual consagração? (opcional)</Label>
                <Select value={cerimoniaId} onValueChange={setCerimoniaId}>
                    <SelectTrigger id="cerimonia" className="h-11 rounded-xl">
                        <SelectValue placeholder="Selecione uma consagração" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="livre">Partilha livre</SelectItem>
                        {cerimonias?.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                                {c.nome || c.medicina_principal} - {formatDateBR(c.data)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="space-y-2">
                <Label htmlFor="texto">Sua partilha</Label>
                <Textarea
                    id="texto"
                    placeholder="Compartilhe sua experiência, insights e transformações..."
                    className="min-h-[150px] resize-none rounded-xl"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                    Seu nome será exibido junto à partilha.
                </p>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
                <Checkbox
                    id="autoriza-instagram"
                    className="mt-0.5"
                    checked={autorizaInstagram}
                    onCheckedChange={(checked) => setAutorizaInstagram(checked === true)}
                />
                <div className="space-y-1">
                    <Label htmlFor="autoriza-instagram" className="cursor-pointer leading-snug">
                        Autorizo compartilhar no Instagram
                    </Label>
                    <p className="text-xs text-muted-foreground">
                        Sua partilha poderá ser publicada no Instagram do Templo Xamânico Consciência Divinal.
                    </p>
                </div>
            </div>

            <Button type="submit" className="h-11 w-full rounded-xl" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enviar partilha
            </Button>
        </form>
    );

    if (isMobile) {
        return (
            <Drawer open={isOpen} onOpenChange={onClose}>
                <DrawerContent className="max-h-[90vh]">
                    <DrawerHeader className="text-left">
                        <DrawerTitle className="text-xl font-semibold">{titulo}</DrawerTitle>
                        <DrawerDescription>{descricao}</DrawerDescription>
                    </DrawerHeader>
                    <div className="overflow-y-auto px-4 pb-6">{formContent}</div>
                </DrawerContent>
            </Drawer>
        );
    }

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>{titulo}</DialogTitle>
                    <DialogDescription>{descricao}</DialogDescription>
                </DialogHeader>
                <div className="pt-2">{formContent}</div>
            </DialogContent>
        </Dialog>
    );
}

// Janela de moderação — visível apenas para admin/guardião
function ModeracaoModal({
    isOpen,
    onClose,
    isMobile,
}: {
    isOpen: boolean;
    onClose: () => void;
    isMobile: boolean;
}) {
    const queryClient = useQueryClient();
    const { data: pendentes = [], isLoading, error } = useDepoimentosPendentes();

    const approveMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from('depoimentos').update({ aprovado: true }).eq('id', id);
            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-depoimentos-pendentes'] });
            queryClient.invalidateQueries({ queryKey: ['depoimentos-aprovados'] });
            toast.success('Partilha aprovada!');
        },
        onError: () => toast.error('Erro ao aprovar'),
    });

    const rejectMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from('depoimentos').delete().eq('id', id);
            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-depoimentos-pendentes'] });
            toast.success('Partilha rejeitada');
        },
        onError: () => toast.error('Erro ao rejeitar'),
    });

    const titulo = 'Moderação de partilhas';
    const descricao = 'Aprove ou rejeite partilhas enviadas pelos consagradores.';

    const content = (
        <div className="space-y-3">
            {isLoading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
            ) : error ? (
                <div className="py-10 text-center">
                    <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-destructive" aria-hidden="true" />
                    <p className="text-sm font-semibold text-foreground">Não foi possível carregar as partilhas</p>
                    <p className="mt-1 text-sm text-muted-foreground">Feche e abra de novo para tentar outra vez.</p>
                </div>
            ) : pendentes.length === 0 ? (
                <div className="py-12 text-center">
                    <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-success" aria-hidden="true" />
                    <p className="font-semibold text-foreground">Nenhuma partilha pendente</p>
                    <p className="mt-1 text-sm text-muted-foreground">Todas as partilhas foram moderadas.</p>
                </div>
            ) : (
                pendentes.map((dep) => (
                    <div key={dep.id} className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
                        <div className="flex items-center gap-3 text-sm">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                                <span className="text-sm font-medium text-primary">
                                    {dep.profiles?.full_name?.charAt(0).toUpperCase() || '?'}
                                </span>
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold text-foreground">{dep.profiles?.full_name || 'Anônimo'}</p>
                                <p className="text-xs text-muted-foreground">
                                    {format(new Date(dep.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                </p>
                            </div>
                            {dep.autoriza_instagram && (
                                <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground">
                                    <Instagram className="h-3 w-3" aria-hidden="true" />
                                    Instagram
                                </span>
                            )}
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{dep.texto}</p>
                        <div className="flex gap-2 pt-1">
                            <LoadingButton
                                className="h-10 flex-1 rounded-xl"
                                onClick={() => approveMutation.mutate(dep.id)}
                                loading={approveMutation.isPending}
                                loadingText="..."
                            >
                                <CheckCircle2 className="mr-1.5 h-4 w-4" /> Aprovar
                            </LoadingButton>
                            <LoadingButton
                                variant="outline"
                                className="h-10 flex-1 rounded-xl text-destructive hover:bg-destructive-subtle hover:text-destructive"
                                onClick={() => rejectMutation.mutate(dep.id)}
                                loading={rejectMutation.isPending}
                                loadingText="..."
                            >
                                <XCircle className="mr-1.5 h-4 w-4" /> Rejeitar
                            </LoadingButton>
                        </div>
                    </div>
                ))
            )}
        </div>
    );

    if (isMobile) {
        return (
            <Drawer open={isOpen} onOpenChange={onClose}>
                <DrawerContent className="max-h-[90vh]">
                    <DrawerHeader className="text-left">
                        <DrawerTitle className="text-xl font-semibold">{titulo}</DrawerTitle>
                        <DrawerDescription>{descricao}</DrawerDescription>
                    </DrawerHeader>
                    <div className="overflow-y-auto px-4 pb-6">{content}</div>
                </DrawerContent>
            </Drawer>
        );
    }

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="flex max-h-[80vh] max-w-lg flex-col">
                <DialogHeader>
                    <DialogTitle>{titulo}</DialogTitle>
                    <DialogDescription>{descricao}</DialogDescription>
                </DialogHeader>
                <div className="flex-1 overflow-y-auto pt-2">{content}</div>
            </DialogContent>
        </Dialog>
    );
}

const Depoimentos: React.FC = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const isMobile = useIsMobile();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isModeracaoOpen, setIsModeracaoOpen] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const [texto, setTexto] = useState('');
    const [cerimoniaId, setCerimoniaId] = useState<string>('livre');
    const [autorizaInstagram, setAutorizaInstagram] = useState(false);
    const observerTarget = useRef<HTMLDivElement>(null);

    // Infinite Query para depoimentos aprovados (Requirements: 6.2)
    const {
        data,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isLoading,
    } = useDepoimentosInfinito();

    const allDepoimentos = data?.pages.flatMap((page) => page.data) || [];

    // Intersection Observer para Infinite Scroll infinito (Substituindo Virtuoso para maior estabilidade)
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
                    fetchNextPage();
                }
            },
            { threshold: 0.1 }
        );

        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }

        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    // Query para cerimônias (para o select) (Requirements: 6.2)
    const { data: cerimonias } = useCerimoniasSelect();

    // Query para depoimentos do usuário (pendentes) (Requirements: 6.2)
    const { data: meusDepoimentos } = useMeusDepoimentosPendentes(user?.id);

    // Query para verificar role do usuário
    const { data: roles } = useRoles();
    const { data: userRoles } = useUserRoles();
    const userRole = user ? getUserRoleFromData(user.id, userRoles, roles) : 'consagrador';
    const canShareAll = userRole === 'admin' || userRole === 'guardiao';
    const canModerate = canShareAll;

    // Contagem de pendentes para badge (apenas para moderadores)
    const { data: pendentesCount } = useDepoimentosPendentes();
    const numeroPendentes = canModerate ? (pendentesCount?.length ?? 0) : 0;

    // Abre modal de moderação automaticamente ao navegar via notificação (?moderar=1).
    // Precisa vir depois de canModerate: ler a variável antes da declaração
    // (inclusive no array de dependências, avaliado durante o render) lança
    // ReferenceError e derruba a página inteira.
    useEffect(() => {
      if (canModerate && searchParams.get('moderar') === '1') {
        setIsModeracaoOpen(true);
        setSearchParams({}, { replace: true });
      }
    }, [canModerate, searchParams, setSearchParams]);

    // Mutation para criar depoimento
    const createMutation = useMutation({
        mutationFn: async () => {
            if (!user) throw new Error('Usuário não autenticado');

            const { error } = await supabase
                .from('depoimentos')
                .insert({
                    user_id: user.id,
                    cerimonia_id: cerimoniaId === 'livre' ? null : cerimoniaId,
                    texto,
                    autoriza_instagram: autorizaInstagram,
                });
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success('Partilha enviada!', {
                description: 'Aguarde a aprovação do administrador para que seja publicada. Gratidão por compartilhar sua experiência!',
            });
            setTexto('');
            setCerimoniaId('livre');
            setAutorizaInstagram(false);
            setIsDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['meus-depoimentos'] });
        },
        onError: () => {
            toast.error('Erro ao enviar partilha', {
                description: 'Não foi possível enviar sua partilha. Tente novamente.',
            });
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!texto.trim()) {
            toast.error('Campo obrigatório', {
                description: 'Por favor, escreva sua partilha antes de enviar.',
            });
            return;
        }
        createMutation.mutate();
    };

    const convidarPeloWhatsApp = () => {
        const url = `${window.location.origin}/partilhas`;
        const msg = `🌿 Se você viveu uma cerimônia no Templo Consciência Divinal, sua partilha pode ajudar outras pessoas a se sentirem mais seguras para dar esse passo.\n\nVeja o que outros compartilharam e deixe a sua também:\n${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    };

    const emRevisao = meusDepoimentos?.length ?? 0;

    const renderColuna = (resto: number, colunas: number) =>
        allDepoimentos
            .filter((_, i) => i % colunas === resto)
            .map((depoimento, index) => (
                <TestimonialCard
                    key={depoimento.id}
                    depoimento={depoimento}
                    user={user}
                    canShareAll={canShareAll}
                    index={index * colunas + resto}
                    isNew={index > 3} // Só anima os que chegam depois dos primeiros
                />
            ));

    return (
        <PageContainer maxWidth="xl">
            <FadeIn>
                <PageHeader
                    illustration="partilhas"
                    title="Partilhas"
                    description="Um espaço sagrado para compartilhar as curas, insights e transformações vivenciadas em nossa jornada."
                    className="mb-5"
                />

                {user && (
                    <div className="mb-8 flex flex-col gap-2 sm:flex-row">
                        <Button className="h-11 rounded-xl px-5" onClick={() => setIsDialogOpen(true)}>
                            <PenLine className="mr-2 h-4 w-4" />
                            Escrever minha partilha
                        </Button>

                        <div className={cn('grid gap-2 sm:flex', canModerate ? 'grid-cols-2' : 'grid-cols-1')}>
                            <Button variant="outline" className="h-11 rounded-xl px-4" onClick={convidarPeloWhatsApp}>
                                <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4 fill-current" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                                </svg>
                                {canModerate ? (
                                    <>
                                        <span className="sm:hidden">Convidar</span>
                                        <span className="hidden sm:inline">Convidar pelo WhatsApp</span>
                                    </>
                                ) : (
                                    'Convidar pelo WhatsApp'
                                )}
                            </Button>

                            {canModerate && (
                                <Button variant="outline" className="h-11 rounded-xl px-4" onClick={() => setIsModeracaoOpen(true)}>
                                    <ShieldCheck className="mr-2 h-4 w-4" />
                                    Moderar
                                    {numeroPendentes > 0 && (
                                        <span
                                            className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-primary-foreground"
                                            aria-label={`${numeroPendentes} pendentes`}
                                        >
                                            {numeroPendentes}
                                        </span>
                                    )}
                                </Button>
                            )}
                        </div>
                    </div>
                )}
            </FadeIn>

            {user && (
                <>
                    <ShareExperienceModal
                        isOpen={isDialogOpen}
                        onClose={() => setIsDialogOpen(false)}
                        isMobile={isMobile}
                        cerimonias={cerimonias}
                        cerimoniaId={cerimoniaId}
                        setCerimoniaId={setCerimoniaId}
                        texto={texto}
                        setTexto={setTexto}
                        autorizaInstagram={autorizaInstagram}
                        setAutorizaInstagram={setAutorizaInstagram}
                        handleSubmit={handleSubmit}
                        isPending={createMutation.isPending}
                    />
                    <ModeracaoModal
                        isOpen={isModeracaoOpen}
                        onClose={() => setIsModeracaoOpen(false)}
                        isMobile={isMobile}
                    />
                </>
            )}

            {/* Aviso de partilha em revisão */}
            {emRevisao > 0 && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl bg-warning-subtle px-4 py-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                    <p className="text-sm text-foreground">
                        {emRevisao === 1 ? 'Você tem 1 partilha em revisão.' : `Você tem ${emRevisao} partilhas em revisão.`}{' '}
                        <span className="text-muted-foreground">Ela aparece aqui depois de aprovada.</span>
                    </p>
                </div>
            )}

            {/* Partilhas em colunas manuais, para os cartões não pularem ao carregar mais */}
            <FadeIn delay={80}>
                {isLoading ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="rounded-2xl border border-border/70 bg-card p-5">
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-full" />
                                    <Skeleton className="h-4 w-[90%]" />
                                    <Skeleton className="h-4 w-[80%]" />
                                </div>
                                <div className="mt-4 flex items-center gap-3 border-t border-border/70 pt-4">
                                    <Skeleton className="h-10 w-10 rounded-full" />
                                    <div className="space-y-1.5">
                                        <Skeleton className="h-3 w-24" />
                                        <Skeleton className="h-3 w-16" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : allDepoimentos.length === 0 ? (
                    <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center">
                        <img src="/ilustracoes/partilhas.png" alt="" width={96} height={96} loading="lazy" className="h-24 w-24" />
                        <p className="mt-4 text-base font-semibold text-foreground">Ainda não há partilhas publicadas</p>
                        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                            As experiências vividas nas cerimônias vão aparecer aqui.
                        </p>
                        {user && (
                            <Button className="mt-5 h-11 rounded-xl px-5" onClick={() => setIsDialogOpen(true)}>
                                <PenLine className="mr-2 h-4 w-4" />
                                Escrever a primeira
                            </Button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="flex flex-col gap-0 md:flex-row md:gap-6">
                            <div className="flex flex-1 flex-col">{renderColuna(0, isMobile ? 1 : 3)}</div>
                            {!isMobile && <div className="flex flex-1 flex-col">{renderColuna(1, 3)}</div>}
                            {!isMobile && <div className="flex flex-1 flex-col">{renderColuna(2, 3)}</div>}
                        </div>

                        {/* Alvo do observer para a rolagem infinita */}
                        <div ref={observerTarget} className="mt-4 flex h-16 w-full items-center justify-center">
                            {isFetchingNextPage && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                    Carregando mais partilhas
                                </div>
                            )}
                            {!hasNextPage && allDepoimentos.length > 0 && (
                                <p className="text-sm text-muted-foreground">Você chegou ao fim das partilhas.</p>
                            )}
                        </div>
                    </>
                )}
            </FadeIn>
        </PageContainer>
    );
};

export default Depoimentos;
