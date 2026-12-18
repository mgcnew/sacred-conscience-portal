/**
 * Uma janela por visita.
 *
 * Quem acabava de chegar recebia até seis janelas no primeiro minuto (tour,
 * aviso da ficha, dois pedidos de notificação, dois de instalação), cada
 * uma com seu próprio cronômetro. Agora as janelas que abrem sozinhas
 * (tour, convite de partilha, instalar o app) pedem a vez aqui: a primeira
 * que pedir fica com a visita, e as outras esperam a próxima.
 *
 * Janelas que respondem a um gesto da pessoa (confirmar inscrição, abrir
 * um menu) não passam por aqui.
 */

const CHAVE = 'janela-da-visita';

export type JanelaAutomatica = 'tour' | 'convite-partilha' | 'instalar-app';

/** true se esta janela pode abrir agora; reserva a visita para ela. */
export function reservarJanela(janela: JanelaAutomatica): boolean {
  try {
    const dona = sessionStorage.getItem(CHAVE);
    if (dona && dona !== janela) return false;
    sessionStorage.setItem(CHAVE, janela);
    return true;
  } catch {
    // Sem sessionStorage (modo privado antigo): deixa abrir.
    return true;
  }
}

/** Conta visitas neste aparelho: uma por sessão do navegador. */
export function contarVisita(): number {
  try {
    const visitas = Number(localStorage.getItem('visitas-ao-portal') || '0');
    if (sessionStorage.getItem('visita-contada')) return visitas;
    sessionStorage.setItem('visita-contada', '1');
    localStorage.setItem('visitas-ao-portal', String(visitas + 1));
    return visitas + 1;
  } catch {
    return 1;
  }
}
