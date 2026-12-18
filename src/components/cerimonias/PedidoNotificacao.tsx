import React, { useState } from 'react';
import { Bell, BellOff, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { requestNotificationPermission } from '@/lib/onesignal';

/**
 * O único pedido de notificação do portal. Aparece dentro da tela de
 * inscrição feita, quando receber avisos faz sentido (a cerimônia tem data,
 * local, o que levar), e não mais por conta própria no primeiro acesso.
 */

type Estado = 'pedindo' | 'ativo' | 'bloqueado' | null;

const permissaoAtual = (): NotificationPermission | 'unsupported' =>
  typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

const PedidoNotificacao: React.FC = () => {
  const [inicial] = useState(permissaoAtual);
  const [estado, setEstado] = useState<Estado>(null);

  // Já ativo, já recusado no navegador ou sem suporte: não há o que pedir.
  if (inicial !== 'default') return null;

  const ativar = async () => {
    setEstado('pedindo');
    // OneSignal registra a inscrição de push; sem ele (localhost, domínio
    // não autorizado), o pedido nativo ao menos guarda a permissão.
    let ok = await requestNotificationPermission();
    if (!ok && permissaoAtual() === 'default' && 'Notification' in window) {
      ok = (await Notification.requestPermission()) === 'granted';
    }
    setEstado(ok || permissaoAtual() === 'granted' ? 'ativo' : 'bloqueado');
  };

  if (estado === 'ativo') {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-primary" aria-live="polite">
        <Check className="h-4 w-4" aria-hidden="true" />
        Pronto: você vai receber os avisos.
      </p>
    );
  }

  if (estado === 'bloqueado') {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-left" aria-live="polite">
        <BellOff className="mt-0.5 h-[18px] w-[18px] shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          As notificações ficaram desligadas. Se mudar de ideia, libere nas configurações do navegador, em permissões deste site.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-left">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-snug text-foreground/85">
        Quer receber avisos desta cerimônia no celular?
      </p>
      <Button
        size="sm"
        variant="outline"
        onClick={ativar}
        disabled={estado === 'pedindo'}
        aria-busy={estado === 'pedindo'}
        className="shrink-0 rounded-lg"
      >
        {estado === 'pedindo' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Ativar'}
      </Button>
    </div>
  );
};

export default PedidoNotificacao;
