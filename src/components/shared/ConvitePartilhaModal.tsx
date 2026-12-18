import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Heart, Loader2, CalendarDays, Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import {
  buscarRespostas,
  responderConvite,
  respostaBloqueiaConvite,
  type RespostasMap,
} from '@/lib/partilhaRespostas';
import { reservarJanela } from '@/lib/janelaDaVisita';

interface CerimoniaPendente {
  cerimoniaId: string;
  cerimoniaNome: string;
  cerimoniaData: string;
}

// Fechar sem escolher (X, tocar fora, Esc) só fecha: não decide nada pela
// pessoa. Para não reabrir a cada volta à página inicial, vale até o fim
// desta sessão do navegador.
const fechadoNaSessaoKey = (userId: string) => `convite-partilha-fechado-${userId}`;

// "Lembrar amanhã" também silencia o convite de outras cerimônias pendentes
// pelo resto do dia, como antes.
const adiadoHojeKey = (userId: string) => `convite-partilha-snoozed-${userId}`;

const dataPorExtenso = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const texto = new Date(y, m - 1, d).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const amanhaCedo = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(6, 0, 0, 0);
  return d;
};

type Acao = 'adiar' | 'recusar' | null;

interface InscricaoPassada {
  cerimonia_id: string;
  cancelada: boolean | null;
  cerimonias: { id: string; nome: string | null; data: string };
}

const ConvitePartilhaModal: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [pendente, setPendente] = useState<CerimoniaPendente | null>(null);
  const [salvando, setSalvando] = useState<Acao>(null);
  const [recusado, setRecusado] = useState(false);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;

    const verificar = async () => {
      if (sessionStorage.getItem(fechadoNaSessaoKey(userId))) return;
      const adiado = localStorage.getItem(adiadoHojeKey(userId));
      if (adiado && new Date(adiado).toDateString() === new Date().toDateString()) return;

      try {
        const hoje = new Date().toISOString().split('T')[0];
        const { data: inscricoes, error } = await supabase
          .from('inscricoes')
          .select('id, cerimonia_id, cancelada, cerimonias!inner ( id, nome, data )')
          .eq('user_id', userId)
          .eq('pago', true)
          .lt('cerimonias.data', hoje)
          .order('cerimonias(data)', { ascending: false })
          .limit(5);
        if (error) throw error;

        const passadas = ((inscricoes ?? []) as unknown as InscricaoPassada[]).filter((i) => !i.cancelada);
        if (passadas.length === 0) return;

        const cerimoniaIds = passadas.map((i) => i.cerimonia_id);
        const [respostas, { data: partilhas }] = await Promise.all([
          buscarRespostas(userId, cerimoniaIds),
          supabase
            .from('depoimentos')
            .select('cerimonia_id')
            .eq('user_id', userId)
            .in('cerimonia_id', cerimoniaIds),
        ]);
        const jaPartilhou = new Set((partilhas ?? []).map((p: { cerimonia_id: string }) => p.cerimonia_id));

        const proxima = passadas.find(
          (i) =>
            !jaPartilhou.has(i.cerimonia_id) &&
            !respostaBloqueiaConvite((respostas as RespostasMap)[i.cerimonia_id]),
        );
        if (!proxima) return;
        if (!reservarJanela('convite-partilha')) return;

        setPendente({
          cerimoniaId: proxima.cerimonias.id,
          cerimoniaNome: proxima.cerimonias.nome || 'Cerimônia',
          cerimoniaData: proxima.cerimonias.data,
        });
        setRecusado(false);
        setOpen(true);
      } catch (err) {
        console.error('Erro ao verificar cerimônias pendentes:', err);
      }
    };

    const timer = setTimeout(verificar, 3000);
    return () => clearTimeout(timer);
  }, [user?.id]);

  const fechar = () => {
    setOpen(false);
    if (user?.id) sessionStorage.setItem(fechadoNaSessaoKey(user.id), '1');
  };

  const handleOpenChange = (next: boolean) => {
    if (next || salvando) return;
    fechar();
  };

  const handlePartilhar = () => {
    setOpen(false);
    navigate(`${ROUTES.PARTILHAS}?cerimonia=${pendente?.cerimoniaId}`);
  };

  const handleAdiar = async () => {
    if (!user?.id || !pendente) return;
    setSalvando('adiar');
    const ok = await responderConvite(user.id, pendente.cerimoniaId, {
      resposta: 'adiada',
      adiadaAte: amanhaCedo(),
    });
    setSalvando(null);
    if (!ok) {
      toast.error('Não conseguimos guardar sua escolha', {
        description: 'Verifique sua conexão e tente de novo.',
      });
      return;
    }
    localStorage.setItem(adiadoHojeKey(user.id), new Date().toISOString());
    setOpen(false);
    toast('Combinado, lembramos amanhã.');
  };

  const handleRecusar = async () => {
    if (!user?.id || !pendente) return;
    setSalvando('recusar');
    const ok = await responderConvite(user.id, pendente.cerimoniaId, { resposta: 'recusada' });
    setSalvando(null);
    if (!ok) {
      toast.error('Não conseguimos guardar sua escolha', {
        description: 'Verifique sua conexão e tente de novo.',
      });
      return;
    }
    setRecusado(true);
  };

  if (!pendente) return null;

  const Title = isMobile ? DrawerTitle : DialogTitle;
  const Description = isMobile ? DrawerDescription : DialogDescription;

  const corpo = recusado ? (
    <div className="px-6 pb-6 pt-2 text-center sm:px-2 sm:pb-1 sm:pt-1" aria-live="polite">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Check className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <Title className="font-body mt-4 text-lg font-semibold text-foreground">
        Tudo bem.
      </Title>
      <Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-balance">
        Não vamos mais perguntar sobre {pendente.cerimoniaNome}, em nenhum aparelho.
      </Description>
      <Button onClick={() => setOpen(false)} variant="outline" className="mt-6 h-12 w-full rounded-xl text-[15px]">
        Fechar
      </Button>
    </div>
  ) : (
    <div className="px-6 pb-6 pt-2 sm:px-2 sm:pb-1 sm:pt-1">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Heart className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <Title className="font-body mt-4 text-xl font-semibold tracking-[-0.01em] text-foreground">
        Como foi sua experiência?
      </Title>
      <Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        Se quiser, conte como foi. Sua partilha pode acolher quem ainda vai chegar.
      </Description>

      <div className="mt-5 flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
        <CalendarDays className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium text-foreground">{pendente.cerimoniaNome}</p>
          <p className="text-sm text-muted-foreground">{dataPorExtenso(pendente.cerimoniaData)}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        <Button onClick={handlePartilhar} disabled={!!salvando} className="h-12 w-full rounded-xl text-[15px]">
          Quero partilhar
        </Button>
        <Button
          variant="outline"
          onClick={handleAdiar}
          disabled={!!salvando}
          aria-busy={salvando === 'adiar'}
          className="h-12 w-full rounded-xl text-[15px]"
        >
          {salvando === 'adiar' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Lembrar amanhã
        </Button>
        <Button
          variant="ghost"
          onClick={handleRecusar}
          disabled={!!salvando}
          aria-busy={salvando === 'recusar'}
          className="h-11 w-full rounded-xl text-sm font-normal text-muted-foreground hover:text-foreground"
        >
          {salvando === 'recusar' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Não quero partilhar sobre esta cerimônia
        </Button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent className="rounded-t-3xl pb-[env(safe-area-inset-bottom)]">{corpo}</DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl p-6 sm:max-w-[400px]">{corpo}</DialogContent>
    </Dialog>
  );
};

export default ConvitePartilhaModal;
