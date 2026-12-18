import { ChevronRight } from 'lucide-react';
import { differenceInCalendarDays } from 'date-fns';
import type { GestaoCerimonia } from '@/hooks/queries/useGestaoCerimonias';
import { parseDateString } from '@/lib/date-utils';
import type { Cerimonia } from '@/types';
import { nomeDaCerimonia, quandoE } from './cerimonia-texto';

/** Até quantos dias à frente uma cerimônia entra nas pendências. */
const JANELA_DIAS = 30;
const MAXIMO = 4;

interface Props {
  cerimonias: Cerimonia[];
  gestao?: Record<string, GestaoCerimonia>;
  vagasLivres: (cerimoniaId: string) => number | null;
  onAbrir: (cerimonia: Cerimonia) => void;
}

/**
 * O que precisa de atenção nas próximas cerimônias, só para admin. Cada
 * linha é uma cerimônia e abre a gestão dela. Some quando está tudo em dia.
 */
export default function PendenciasAdmin({ cerimonias, gestao, vagasLivres, onAbrir }: Props) {
  if (!gestao) return null;

  const hoje = new Date();
  const itens = cerimonias
    .filter((c) => {
      const dias = differenceInCalendarDays(parseDateString(c.data), hoje);
      return dias >= 0 && dias <= JANELA_DIAS;
    })
    .map((c) => {
      const g = gestao[c.id];
      if (!g) return null;
      const avisos: string[] = [];
      if (g.semPagar) avisos.push(g.semPagar === 1 ? '1 sem pagar' : `${g.semPagar} sem pagar`);
      if (g.semFicha) avisos.push(g.semFicha === 1 ? '1 sem ficha de saúde' : `${g.semFicha} sem ficha de saúde`);
      const livres = vagasLivres(c.id);
      if (livres !== null && livres > 0 && g.esperaSemAviso) {
        avisos.push(g.esperaSemAviso === 1 ? "1 na espera para avisar da vaga" : `${g.esperaSemAviso} na espera para avisar da vaga`);
      }
      return avisos.length ? { cerimonia: c, avisos } : null;
    })
    .filter((x): x is { cerimonia: Cerimonia; avisos: string[] } => x !== null)
    .slice(0, MAXIMO);

  if (!itens.length) return null;

  return (
    <section aria-labelledby="titulo-pendencias" className="mb-6">
      <h2 id="titulo-pendencias" className="mb-2 text-base font-semibold text-foreground">
        Pendências
      </h2>
      <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/70 bg-card">
        {itens.map(({ cerimonia, avisos }) => (
          <li key={cerimonia.id}>
            <button
              type="button"
              onClick={() => onAbrir(cerimonia)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {nomeDaCerimonia(cerimonia)}
                </span>
                <span className="block text-xs text-muted-foreground">{quandoE(cerimonia)}</span>
                <span className="mt-0.5 block text-sm text-foreground">
                  {avisos.join(' · ').replace(/^./, (l) => l.toUpperCase())}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
