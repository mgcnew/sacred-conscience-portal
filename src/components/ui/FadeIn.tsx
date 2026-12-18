import React from 'react';

interface FadeInProps {
  children: React.ReactNode;
  className?: string;
  /** Mantidos para não quebrar quem chama; não animam mais. */
  delay?: number;
  duration?: number;
}

/**
 * Antes fazia cada bloco subir e aparecer ao entrar na tela. Agora a página
 * inteira esmaece de uma vez na troca de rota (TransicaoDePagina, no
 * MainLayout), então este invólucro só preserva o layout de quem o usa.
 */
const FadeIn: React.FC<FadeInProps> = ({ children, className }) => (
  <div className={className}>{children}</div>
);

export default FadeIn;
