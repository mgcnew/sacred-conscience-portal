import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useUserAnamnese } from '@/hooks/queries/useProfiles';
import { useBoasVindas } from '@/hooks/queries/useBoasVindas';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ClipboardList, ShieldCheck, Info, ArrowRight } from 'lucide-react';
import { ROUTES } from '@/constants';

/**
 * Explica a ficha de anamnese a quem ainda não preencheu. Abre uma vez na
 * vida da conta, depois do tour de boas-vindas (nunca as duas juntas), e
 * nunca para quem já tem a ficha.
 */
const AnamneseWelcomeModal: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);

  const { data: anamnese, isSuccess: anamneseCarregada } = useUserAnamnese(user?.id);
  const { carregado, jaViu, marcarVista } = useBoasVindas(user?.id);

  const deveAbrir =
    !!user?.id &&
    carregado &&
    anamneseCarregada &&
    !anamnese &&
    jaViu('tour') &&
    !jaViu('anamnese');

  useEffect(() => {
    if (!deveAbrir) return;
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [deveAbrir]);

  const dismiss = () => {
    marcarVista('anamnese');
    setOpen(false);
  };

  const handleGoToAnamnese = () => {
    dismiss();
    navigate(ROUTES.ANAMNESE);
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md w-[calc(100vw-2rem)] max-h-[90dvh] p-0 flex flex-col rounded-2xl gap-0 [&>button]:hidden overflow-hidden">

        <div className="px-6 pt-7 pb-2 text-center shrink-0">
          <img
            src="/emblema.png"
            alt=""
            width={64}
            height={64}
            className="mx-auto h-16 w-16 object-contain"
          />
          <DialogTitle className="font-body mt-4 text-xl font-semibold tracking-[-0.01em] text-foreground text-balance">
            Seja bem-vindo(a) à sua jornada
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-balance">
            Antes da primeira cerimônia, há um passo importante.
          </DialogDescription>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-4 space-y-4">
          {[
            {
              icon: ClipboardList,
              text: 'A ficha de anamnese é o seu histórico de saúde e intenções. Com ela, a equipe te acolhe com segurança e cuidado em cada cerimônia.',
            },
            {
              icon: ShieldCheck,
              text: 'Tudo o que você escrever é confidencial e usado só para cuidar da sua segurança física e espiritual.',
            },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-start gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="text-[15px] leading-relaxed text-foreground/85">{text}</p>
            </div>
          ))}

          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
            <Info className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
            <p className="text-sm leading-relaxed text-foreground/85">
              A confirmação de presença nas cerimônias só fica disponível depois que a ficha estiver completa.
            </p>
          </div>
        </div>

        <div className="shrink-0 border-t border-border px-6 pb-6 pt-4 space-y-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl p-1 -m-1">
            <Checkbox
              checked={checked}
              onCheckedChange={(v) => setChecked(!!v)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded-md"
            />
            <span className="select-none text-sm leading-relaxed text-foreground/85">
              Entendi que preciso preencher a ficha de anamnese para participar das cerimônias.
            </span>
          </label>

          <Button
            onClick={handleGoToAnamnese}
            disabled={!checked}
            className="h-12 w-full rounded-xl text-[15px] font-semibold"
          >
            Preencher minha ficha agora
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            onClick={dismiss}
            disabled={!checked}
            className="h-11 w-full rounded-xl text-sm font-normal text-muted-foreground hover:text-foreground"
          >
            Fazer mais tarde
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
};

export default AnamneseWelcomeModal;
