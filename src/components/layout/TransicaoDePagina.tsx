import { useEffect, useRef, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Tempo da saída; casado com .page-saindo em index.css. */
const SAIDA_MS = 100;

/**
 * Troca de página com esmaecer: ao mudar de rota, a página atual continua
 * na tela enquanto some (100ms) e só então a nova entra (160ms). Mudanças
 * que não trocam o caminho (filtros na URL) não animam.
 */
export default function TransicaoDePagina() {
  const location = useLocation();
  const outlet = useOutlet();
  const [caminhoNaTela, setCaminhoNaTela] = useState(location.pathname);
  const ultimaPagina = useRef(outlet);
  const trocando = location.pathname !== caminhoNaTela;

  // Guarda a página que está na tela para continuar mostrando-a na saída.
  if (!trocando) ultimaPagina.current = outlet;

  useEffect(() => {
    if (location.pathname === caminhoNaTela) return;
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setCaminhoNaTela(location.pathname), semMovimento ? 0 : SAIDA_MS);
    return () => window.clearTimeout(t);
  }, [location.pathname, caminhoNaTela]);

  return (
    <div key={caminhoNaTela} className={cn('page-transition', trocando && 'page-saindo')}>
      {trocando ? ultimaPagina.current : outlet}
    </div>
  );
}
