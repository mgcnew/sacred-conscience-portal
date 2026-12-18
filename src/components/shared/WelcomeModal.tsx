import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CalendarHeart, CheckCircle2, Leaf, MessageCircleHeart } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { useBoasVindas } from '@/hooks/queries/useBoasVindas';
import { reservarJanela } from '@/lib/janelaDaVisita';

/**
 * Tour de boas-vindas: três telas, uma vez na vida.
 *
 * Só abre na página inicial, ou seja, depois de perfil e ficha prontos (o
 * layout não deixa chegar aqui antes). Antes ele abria por cima da ficha e
 * mandava a pessoa preencher a ficha que ela já estava preenchendo.
 */

interface Tela {
  titulo: string;
  descricao: string;
  corpo: React.ReactNode;
}

const WelcomeModal: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState(0);

  const { carregado, jaViu, marcarVista } = useBoasVindas(user?.id);
  const viuTour = jaViu('tour');
  const naInicial = pathname === ROUTES.HOME;

  useEffect(() => {
    if (!user?.id || !carregado || viuTour || !naInicial) return;
    const timer = setTimeout(() => {
      if (reservarJanela('tour')) setAberto(true);
    }, 800);
    return () => clearTimeout(timer);
  }, [user?.id, carregado, viuTour, naInicial]);

  const fechar = () => {
    marcarVista('tour');
    setAberto(false);
  };

  const irPara = (rota: string) => {
    fechar();
    navigate(rota);
  };

  const telas: Tela[] = [
    {
      titulo: 'Que bom ter você aqui',
      descricao: 'Sua ficha está pronta. Agora o templo é seu também.',
      corpo: (
        <blockquote className="rounded-2xl bg-muted/50 px-5 py-4 text-center">
          <p className="text-[15px] italic leading-relaxed text-foreground/80">
            “Quem sabe o Criador não trouxe você aqui pra tomar uma xícara de chá conosco.”
          </p>
        </blockquote>
      ),
    },
    {
      titulo: 'Como funciona',
      descricao: 'Do convite à cerimônia, em três passos.',
      corpo: (
        <ol className="space-y-3">
          {[
            { icon: CalendarHeart, texto: 'Escolha uma cerimônia em Cerimônias.' },
            { icon: CheckCircle2, texto: 'Faça sua inscrição. A tela seguinte mostra o que levar.' },
            { icon: CalendarCheck, texto: 'Perto da data, confirme sua presença pelo portal.' },
          ].map(({ icon: Icon, texto }, i) => (
            <li key={texto} className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="pt-1.5 text-[15px] leading-snug text-foreground/85">
                <span className="sr-only">Passo {i + 1}: </span>
                {texto}
              </p>
            </li>
          ))}
        </ol>
      ),
    },
    {
      titulo: 'Por onde começar',
      descricao: 'Se for a sua primeira vez, estes dois caminhos ajudam a chegar mais tranquilo.',
      corpo: (
        <div className="space-y-2.5">
          {[
            { icon: Leaf, titulo: 'Conhecer as medicinas', texto: 'O que é cada uma e como se preparar.', rota: ROUTES.MEDICINAS },
            { icon: MessageCircleHeart, titulo: 'Ler as partilhas', texto: 'Relatos de quem já viveu a cerimônia.', rota: ROUTES.PARTILHAS },
          ].map(({ icon: Icon, titulo, texto, rota }) => (
            <button
              key={rota}
              type="button"
              onClick={() => irPara(rota)}
              className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-foreground">{titulo}</span>
                <span className="block text-sm text-muted-foreground">{texto}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </div>
      ),
    },
  ];

  const tela = telas[passo];
  const ultimo = passo === telas.length - 1;
  const Title = isMobile ? DrawerTitle : DialogTitle;
  const Description = isMobile ? DrawerDescription : DialogDescription;

  const corpo = (
    <div className="flex flex-col px-6 pb-6 pt-6">
      {passo === 0 && (
        <img src="/emblema.png" alt="" width={64} height={64} className="mx-auto mb-4 h-16 w-16 object-contain" />
      )}
      <p className="text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
        {passo + 1} de {telas.length}
      </p>
      <Title className="font-body mt-1 text-center text-xl font-semibold tracking-[-0.01em] text-foreground">
        {tela.titulo}
      </Title>
      <Description className="mt-1.5 text-center text-[15px] leading-relaxed text-muted-foreground">
        {tela.descricao}
      </Description>

      <div className="mt-5">{tela.corpo}</div>

      <div className="mt-6 flex justify-center gap-1.5" aria-hidden="true">
        {telas.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all duration-300 ${i === passo ? 'w-6 bg-primary' : 'w-1.5 bg-border'}`}
          />
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <Button
          onClick={ultimo ? fechar : () => setPasso((p) => p + 1)}
          className="h-12 w-full rounded-xl text-[15px]"
        >
          {ultimo ? 'Entrar no templo' : 'Continuar'}
        </Button>
        <Button
          variant="ghost"
          onClick={passo > 0 ? () => setPasso((p) => p - 1) : fechar}
          className="h-11 w-full rounded-xl text-[15px] text-muted-foreground"
        >
          {passo > 0 ? 'Voltar' : 'Pular'}
        </Button>
      </div>
    </div>
  );

  const aoMudar = (v: boolean) => {
    if (!v) fechar();
  };

  if (isMobile) {
    return (
      <Drawer open={aberto} onOpenChange={aoMudar}>
        <DrawerContent className="rounded-t-3xl pb-[env(safe-area-inset-bottom)]">{corpo}</DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="rounded-2xl p-0 sm:max-w-[420px]">{corpo}</DialogContent>
    </Dialog>
  );
};

export default WelcomeModal;
