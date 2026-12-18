import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, AlertCircle, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/shared/StatusBadge";
import { InscriptionSkeleton } from "./skeletons/InscriptionSkeleton";
import { ROUTES } from "@/constants/routes";
import { useConfirmarPresenca } from "@/hooks/queries/useConfirmacaoPresenca";
import type { MyInscription } from "@/hooks/queries/useMyInscriptions";

interface MyInscriptionsSectionProps {
  inscriptions: MyInscription[];
  isLoading: boolean;
  error: Error | null;
}

export function MyInscriptionsSection({
  inscriptions,
  isLoading,
  error,
}: MyInscriptionsSectionProps) {
  const navigate = useNavigate();
  const confirmarPresenca = useConfirmarPresenca();

  if (isLoading) {
    return <InscriptionSkeleton count={3} />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
        <AlertCircle className="h-10 w-10" />
        <p className="text-sm">Erro ao carregar inscrições</p>
      </div>
    );
  }

  if (!inscriptions || inscriptions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {inscriptions.map((inscription) => {
        const [year, month, day] = inscription.cerimonia.data.split('-').map(Number);
        const ceremonyDate = new Date(year, month - 1, day);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const daysUntil = differenceInDays(ceremonyDate, today);
        const isUpcoming = daysUntil >= 0 && daysUntil <= 7;
        const isPast = daysUntil < 0;

        return (
          <Card
            key={inscription.id}
            className="overflow-hidden cursor-pointer rounded-2xl border border-border/70 shadow-none transition-all hover:border-border hover:shadow-[0_8px_22px_-12px_hsl(160_30%_10%/0.4)] active:scale-[0.99]"
            onClick={() => {
              const targetTab = isPast ? '?tab=historico' : '';
              if (!inscription.pago && inscription.status !== 'cancelada') {
                navigate(`${ROUTES.CERIMONIAS}${targetTab}#pagar-${inscription.cerimonia.id}`);
              } else {
                navigate(`${ROUTES.CERIMONIAS}${targetTab}#${inscription.cerimonia.id}`);
              }
            }}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="flex-1 text-base font-semibold leading-snug">
                  {inscription.cerimonia.nome || "Cerimônia"}
                </h3>
                <StatusBadge
                  status={
                    inscription.status === "confirmada"
                      ? "success"
                      : inscription.status === "cancelada"
                      ? "error"
                      : "pending"
                  }
                  label={
                    inscription.status === "confirmada"
                      ? "Confirmada"
                      : inscription.status === "cancelada"
                      ? "Cancelada"
                      : "Pendente"
                  }
                />
              </div>

              <div className="mb-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="inline-block first-letter:uppercase">
                  {format(ceremonyDate, "EEEE, d 'de' MMMM", { locale: ptBR }).replace("-feira", "")}
                </span>
                {isUpcoming && (
                  <span className="ml-auto shrink-0 rounded-full bg-sacred-gold px-2.5 py-0.5 text-xs font-semibold text-sacred-gold-foreground">
                    {daysUntil === 0 ? "Hoje" : daysUntil === 1 ? "Amanhã" : `Em ${daysUntil} dias`}
                  </span>
                )}
              </div>


              <div className="flex flex-wrap items-center justify-between gap-2">
                {!inscription.pago && inscription.status !== 'cancelada' && (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-9 rounded-full px-4 text-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      const targetTab = isPast ? '?tab=historico' : '';
                      navigate(`${ROUTES.CERIMONIAS}${targetTab}#pagar-${inscription.cerimonia.id}`);
                    }}
                  >
                    Pagar agora
                  </Button>
                )}

                {daysUntil >= 0 && daysUntil <= 7 && inscription.pago && (
                  inscription.presenca_confirmada ? (
                    <div className="flex items-center gap-1.5 text-sm font-medium text-success">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Presença confirmada</span>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full px-4 text-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        confirmarPresenca.mutate(inscription.id);
                      }}
                      disabled={confirmarPresenca.isPending}
                    >
                      <CheckCircle2 className="mr-1.5 h-4 w-4 shrink-0" />
                      Confirmar presença
                    </Button>
                  )
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto h-9 -mr-2 text-sm text-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    const targetTab = isPast ? '?tab=historico' : '';
                    navigate(`${ROUTES.CERIMONIAS}${targetTab}#${inscription.cerimonia.id}`);
                  }}
                >
                  Ver detalhes
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
