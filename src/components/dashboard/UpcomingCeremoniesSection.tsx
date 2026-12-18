import { AlertCircle, Clock, MapPin, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { CeremonySkeleton } from "./skeletons/CeremonySkeleton";
import { ROUTES } from "@/constants/routes";
import type { CerimoniasComVagas } from "@/hooks/queries/useUpcomingCeremonies";

interface UpcomingCeremoniesSectionProps {
  ceremonies: CerimoniasComVagas[];
  isLoading: boolean;
  error: Error | null;
  hasAnamnese: boolean;
}

const horaCurta = (h?: string | null) => {
  if (!h) return null;
  const hm = h.slice(0, 5);
  return hm.endsWith(":00") ? `${hm.slice(0, 2)}h` : hm.replace(":", "h");
};

const Vagas = ({ n, sobreFoto = false }: { n: number; sobreFoto?: boolean }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
      n > 0
        ? sobreFoto
          ? "bg-background/95 text-foreground"
          : "bg-success-subtle text-success"
        : "bg-muted text-muted-foreground"
    }`}
  >
    <Users className="h-3 w-3" aria-hidden="true" />
    {n > 0 ? `${n} ${n === 1 ? "vaga" : "vagas"}` : "Esgotado"}
  </span>
);

export function UpcomingCeremoniesSection({
  ceremonies,
  isLoading,
  error,
  hasAnamnese,
}: UpcomingCeremoniesSectionProps) {
  const navigate = useNavigate();

  if (isLoading) {
    return <CeremonySkeleton count={3} />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-border/70 bg-card py-8 text-center text-muted-foreground">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
        <p className="text-sm">Não foi possível carregar as cerimônias. Tente de novo em instantes.</p>
      </div>
    );
  }

  if (!ceremonies || ceremonies.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-8 text-center">
        <img src="/ilustracoes/cerimonias.png" alt="" width={88} height={88} loading="lazy" className="h-[88px] w-[88px]" />
        <p className="mt-3 text-[15px] font-semibold text-foreground">Nenhuma data aberta agora</p>
        <p className="mt-1 text-sm text-muted-foreground">Novas cerimônias serão anunciadas em breve.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!hasAnamnese && (
        <Alert className="rounded-2xl border-warning/30 bg-warning-subtle">
          <AlertCircle className="h-4 w-4 text-warning" />
          <AlertDescription className="text-sm text-foreground/85">
            Você precisa preencher sua{" "}
            <button
              onClick={() => navigate(ROUTES.ANAMNESE)}
              className="font-semibold text-foreground underline underline-offset-2"
            >
              ficha de anamnese
            </button>{" "}
            antes de se inscrever nas cerimônias.
          </AlertDescription>
        </Alert>
      )}

      {ceremonies.map((ceremony) => {
        const [year, month, day] = ceremony.data.split("-").map(Number);
        const dateObj = new Date(year, month - 1, day);
        const dayNum = dateObj.getDate();
        const monthShort = dateObj.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
        const weekday = dateObj.toLocaleDateString("pt-BR", { weekday: "long" }).split("-")[0];
        const hora = horaCurta(ceremony.horario);
        const abrir = () => navigate(`${ROUTES.CERIMONIAS}#${ceremony.id}`);

        const Data = (
          <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-background/95 py-1.5 text-foreground shadow-sm">
            <span className="text-xl font-semibold leading-none tabular-nums">{dayNum}</span>
            <span className="mt-0.5 text-xs font-medium capitalize text-muted-foreground">{monthShort}</span>
          </div>
        );

        return (
          <button
            key={ceremony.id}
            type="button"
            onClick={abrir}
            className="group block w-full overflow-hidden rounded-2xl border border-border/70 bg-card text-left transition-all hover:border-border hover:shadow-[0_8px_22px_-12px_hsl(160_30%_10%/0.4)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* A foto da cerimônia aparece inteira: antes um véu da cor do
                fundo apagava a imagem pela metade. */}
            {ceremony.banner_url ? (
              <div className="relative aspect-[16/7] w-full overflow-hidden bg-muted">
                <img
                  src={ceremony.banner_url}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                />
                <div className="absolute left-3 top-3">{Data}</div>
                <div className="absolute bottom-3 right-3">
                  <Vagas n={ceremony.vagas_disponiveis} sobreFoto />
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-3 p-4">
              {!ceremony.banner_url && (
                <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 py-2 text-primary">
                  <span className="text-xl font-semibold leading-none tabular-nums">{dayNum}</span>
                  <span className="mt-0.5 text-xs font-medium capitalize">{monthShort}</span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold leading-snug text-foreground line-clamp-2">
                  {ceremony.nome || "Cerimônia"}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="capitalize">{weekday}</span>
                  {hora && <span>· {hora}</span>}
                </p>
                {ceremony.local && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ceremony.local}</span>
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between gap-2">
                  {ceremony.medicina_principal ? (
                    <span className="truncate rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                      {ceremony.medicina_principal}
                    </span>
                  ) : <span />}
                  {!ceremony.banner_url && <Vagas n={ceremony.vagas_disponiveis} />}
                  {ceremony.banner_url && (
                    <span className="text-sm font-medium text-primary">Ver detalhes</span>
                  )}
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
