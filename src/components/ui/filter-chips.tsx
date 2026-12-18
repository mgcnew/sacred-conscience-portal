import { cn } from '@/lib/utils';

export interface FilterChipOption {
  value: string;
  label: string;
  count?: number;
}

interface FilterChipsProps {
  options: FilterChipOption[];
  value: string;
  onChange: (value: string) => void;
  /** Nome do grupo, lido por leitor de tela. */
  label: string;
  className?: string;
}

/**
 * Uma fileira de pílulas para um único filtro. Substitui as caixas de
 * seleção empilhadas: a pessoa vê todas as opções de uma vez e troca com um
 * toque. No celular a fileira rola de lado em vez de quebrar linha.
 */
export function FilterChips({ options, value, onChange, label, className }: FilterChipsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        '-mx-2 flex gap-2 overflow-x-auto px-2 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden',
        className
      )}
    >
      {options.map((opt) => {
        const ativo = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={ativo}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              ativo
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:bg-muted'
            )}
          >
            {opt.label}
            {opt.count !== undefined && (
              <span className={cn('tabular-nums', ativo ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
