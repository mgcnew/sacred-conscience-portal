import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { parseDateString } from '@/lib/date-utils';
import type { Cerimonia } from '@/types';

export function nomeDaCerimonia(c: Pick<Cerimonia, 'nome' | 'medicina_principal'>) {
  return c.nome || c.medicina_principal || 'Cerimônia';
}

/** "Sábado, 20 de dezembro · 19h" */
export function quandoE(c: Pick<Cerimonia, 'data' | 'horario'>) {
  const d = format(parseDateString(c.data), "EEEE, d 'de' MMMM", { locale: ptBR }).replace('-feira', '');
  const dia = d.charAt(0).toUpperCase() + d.slice(1);
  if (!c.horario) return dia;
  const [h, m] = c.horario.split(':');
  return `${dia} · ${Number(h)}h${m && m !== '00' ? m : ''}`;
}
