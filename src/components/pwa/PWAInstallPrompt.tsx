import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus, Share, X } from 'lucide-react';
import { contarVisita, reservarJanela } from '@/lib/janelaDaVisita';

/**
 * O único aviso de instalar o app. Havia dois (um aqui, outro em diálogo
 * no layout), e o do iPhone abria 2s depois de entrar, no meio da ficha.
 * Agora: só a partir da segunda visita, nunca na ficha (o layout não monta
 * este aviso lá), e só se nenhuma outra janela já abriu nesta visita.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISPENSADO = 'pwa-prompt-dismissed';
const INTERVALO_MS = 14 * 24 * 60 * 60 * 1000;
const ESPERA_MS = 4000;

const isIOS = () => /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());

const jaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

const dispensadoRecente = () => {
  const quando = Number(localStorage.getItem(DISPENSADO) || 0);
  return quando > 0 && Date.now() - quando < INTERVALO_MS;
};

export const PWAInstallPrompt: React.FC = () => {
  const [evento, setEvento] = useState<BeforeInstallPromptEvent | null>(null);
  const [visivel, setVisivel] = useState<'android' | 'ios' | null>(null);

  useEffect(() => {
    if (jaInstalado()) return;
    const visitas = contarVisita();
    if (visitas < 2 || dispensadoRecente()) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const mostrar = (tipo: 'android' | 'ios') => {
      timer = setTimeout(() => {
        if (reservarJanela('instalar-app')) setVisivel(tipo);
      }, ESPERA_MS);
    };

    if (isIOS()) {
      mostrar('ios');
      return () => clearTimeout(timer);
    }

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault();
      setEvento(e as BeforeInstallPromptEvent);
      mostrar('android');
    };
    window.addEventListener('beforeinstallprompt', aoPoderInstalar);
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPoderInstalar);
      clearTimeout(timer);
    };
  }, []);

  const dispensar = () => {
    setVisivel(null);
    localStorage.setItem(DISPENSADO, Date.now().toString());
  };

  const instalar = async () => {
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    setEvento(null);
    if (outcome === 'accepted') setVisivel(null);
    else dispensar();
  };

  if (!visivel) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="instalar-titulo"
      className="fixed bottom-20 left-3 right-3 z-50 animate-in slide-in-from-bottom-4 duration-300 md:bottom-4 md:left-auto md:right-4 md:w-96"
    >
      <div className="rounded-2xl border border-border bg-card p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <img src="/emblema.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" />
          <div className="min-w-0 flex-1">
            <h3 id="instalar-titulo" className="font-body text-[15px] font-semibold text-foreground">
              Tenha o templo na tela inicial
            </h3>
            <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
              Abre como um app, direto do seu celular.
            </p>
          </div>
          <button
            onClick={dispensar}
            aria-label="Dispensar"
            className="-m-1 rounded-lg p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {visivel === 'ios' ? (
          <ol className="mt-3 space-y-2 text-sm text-foreground/85">
            <li className="flex items-center gap-2.5">
              <Share className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Toque em Compartilhar, na barra do Safari.
            </li>
            <li className="flex items-center gap-2.5">
              <Plus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Escolha “Adicionar à Tela de Início”.
            </li>
          </ol>
        ) : null}

        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="ghost" onClick={dispensar} className="h-10 flex-1 rounded-xl text-muted-foreground">
            {visivel === 'ios' ? 'Entendi' : 'Agora não'}
          </Button>
          {visivel === 'android' && (
            <Button size="sm" onClick={instalar} className="h-10 flex-1 rounded-xl">
              Instalar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PWAInstallPrompt;
