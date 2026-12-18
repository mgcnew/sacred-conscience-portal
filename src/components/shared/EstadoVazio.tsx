import React from 'react';
import { cn } from '@/lib/utils';

interface EstadoVazioProps {
  /** Nome de uma ilustração da casa (public/ilustracoes/<nome>.png). */
  ilustracao: string;
  titulo: string;
  descricao?: React.ReactNode;
  /** Ações (botões) abaixo do texto. */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Estado vazio padrão do app: ilustração da casa, título curto e uma linha
 * explicando o que vai aparecer ali. Mesmo desenho de Cerimônias e Galeria.
 */
const EstadoVazio: React.FC<EstadoVazioProps> = ({ ilustracao, titulo, descricao, children, className }) => (
  <div
    className={cn(
      'flex flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-10 text-center',
      className
    )}
  >
    <img
      src={`/ilustracoes/${ilustracao}.png`}
      alt=""
      width={96}
      height={96}
      loading="lazy"
      className="h-24 w-24"
    />
    <p className="mt-4 text-base font-semibold text-foreground">{titulo}</p>
    {descricao && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{descricao}</p>}
    {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
);

export default EstadoVazio;
