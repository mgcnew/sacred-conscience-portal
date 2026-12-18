import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Copy, CopyPlus, Pencil, Phone, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { FilterChips } from '@/components/ui/filter-chips';
import ListaEsperaAdmin from '@/components/admin/ListaEsperaAdmin';
import { useIsMobile } from '@/hooks/use-mobile';
import { Switch } from '@/components/ui/switch';
import { useAlternarInscricoes, useMarcarPagamento, type GestaoCerimonia as Gestao, type InscritoGestao } from '@/hooks/queries/useGestaoCerimonias';
import { parseDateString } from '@/lib/date-utils';
import { nomeDaCerimonia, quandoE } from './cerimonia-texto';
import { cn } from '@/lib/utils';
import type { Cerimonia } from '@/types';

const FORMA_PAGAMENTO: Record<string, string> = {
  pix: 'Pix',
  dinheiro: 'No local',
  presencial: 'No local',
  cartao: 'Cartão',
  credito: 'Cartão',
  mercadopago: 'Mercado Pago',
};

const formaPagamento = (forma: string | null) =>
  forma ? FORMA_PAGAMENTO[forma.toLowerCase()] ?? forma : 'Forma não informada';

const PILULA = 'inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium';

/** Link de WhatsApp a partir de um telefone digitado livremente. */
const linkWhatsApp = (telefone: string) => {
  const so = telefone.replace(/\D/g, '');
  return `https://wa.me/${so.length <= 11 ? `55${so}` : so}`;
};

type Filtro = 'todos' | 'sem-pagar' | 'sem-ficha';

interface Props {
  cerimonia: Cerimonia | null;
  gestao?: Gestao;
  /** Vagas livres agora; null quando a cerimônia não tem limite. */
  vagasLivres: number | null;
  carregando?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEditar: (cerimonia: Cerimonia) => void;
  onDuplicar: (cerimonia: Cerimonia) => void;
}

/**
 * Gaveta de gestão de uma cerimônia, só para admin: quem está inscrito,
 * quem falta pagar ou preencher a ficha, e a lista de espera. Tudo o que
 * antes pedia uma ida ao painel Admin.
 */
export default function GestaoCerimonia({
  cerimonia,
  gestao,
  vagasLivres,
  carregando,
  open,
  onOpenChange,
  onEditar,
  onDuplicar,
}: Props) {
  const isMobile = useIsMobile();

  if (!cerimonia) return null;

  const titulo = nomeDaCerimonia(cerimonia);
  const descricao = quandoE(cerimonia);
  const corpo = (
    <Conteudo
      key={cerimonia.id}
      cerimonia={cerimonia}
      gestao={gestao}
      vagasLivres={vagasLivres}
      carregando={carregando}
      onEditar={() => {
        onOpenChange(false);
        onEditar(cerimonia);
      }}
      onDuplicar={() => {
        onOpenChange(false);
        onDuplicar(cerimonia);
      }}
    />
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92vh]">
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-xl font-semibold">{titulo}</DrawerTitle>
            <DrawerDescription>{descricao}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-6">{corpo}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-lg flex-col">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        <div className="-mx-6 flex-1 overflow-y-auto px-6">{corpo}</div>
      </DialogContent>
    </Dialog>
  );
}

function Conteudo({
  cerimonia,
  gestao,
  vagasLivres,
  carregando,
  onEditar,
  onDuplicar,
}: {
  cerimonia: Cerimonia;
  gestao?: Gestao;
  vagasLivres: number | null;
  carregando?: boolean;
  onEditar: () => void;
  onDuplicar: () => void;
}) {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  // A gaveta recebe uma cópia da cerimônia; guardo o estado aqui para o
  // interruptor responder na hora, sem esperar a agenda recarregar.
  const [abertas, setAbertas] = useState(cerimonia.inscricoes_abertas !== false);
  const alternar = useAlternarInscricoes();
  const inscritos = useMemo(() => gestao?.inscritos ?? [], [gestao]);
  const lista = useMemo(() => {
    if (filtro === 'sem-pagar') return inscritos.filter((i) => !i.pago);
    if (filtro === 'sem-ficha') return inscritos.filter((i) => !i.temFicha);
    return inscritos;
  }, [inscritos, filtro]);

  const vagasTexto = cerimonia.vagas ? `de ${cerimonia.vagas}` : 'inscritos';

  const copiarLista = async () => {
    const linhas = inscritos.map(
      (i, n) => `${n + 1}. ${i.nome}${i.pago ? '' : ' (sem pagar)'}${i.temFicha ? '' : ' (sem ficha)'}`
    );
    const texto = [
      `${nomeDaCerimonia(cerimonia)} · ${format(parseDateString(cerimonia.data), 'dd/MM')}`,
      '',
      ...linhas,
      gestao?.naEspera ? `\nLista de espera: ${gestao.naEspera}` : '',
    ]
      .join('\n')
      .trim();
    await navigator.clipboard.writeText(texto);
    toast.success('Lista copiada', { description: 'Cole no WhatsApp ou onde precisar.' });
  };

  return (
    <div className="space-y-5">
      {/* Números */}
      <div className="grid grid-cols-4 gap-2 rounded-2xl border border-border/70 bg-card p-3 text-center">
        <Numero valor={inscritos.length} rotulo={vagasTexto} />
        <Numero valor={gestao?.pagos ?? 0} rotulo="pagos" />
        <Numero valor={gestao?.semPagar ?? 0} rotulo="sem pagar" alerta={(gestao?.semPagar ?? 0) > 0} />
        <Numero valor={gestao?.naEspera ?? 0} rotulo="na espera" />
      </div>

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card px-4 py-3">
        <div className="min-w-0">
          <p id="gestao-inscricoes-abertas" className="text-sm font-semibold text-foreground">
            {abertas ? 'Inscrições abertas' : 'Inscrições fechadas'}
          </p>
          <p className="text-xs text-muted-foreground">
            {abertas
              ? 'Qualquer pessoa com a ficha em dia pode se inscrever.'
              : 'Quem já está inscrito continua. Ninguém novo entra.'}
          </p>
        </div>
        <Switch
          aria-labelledby="gestao-inscricoes-abertas"
          checked={abertas}
          disabled={alternar.isPending}
          onCheckedChange={(v) =>
            alternar.mutate(
              { cerimoniaId: cerimonia.id, abertas: v },
              { onSuccess: () => setAbertas(v) }
            )
          }
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" className="h-11 rounded-xl px-2" onClick={copiarLista} disabled={!inscritos.length}>
          <Copy className="mr-1.5 h-4 w-4 shrink-0" />
          Copiar lista
        </Button>
        <Button variant="outline" className="h-11 rounded-xl px-2" onClick={onEditar}>
          <Pencil className="mr-1.5 h-4 w-4 shrink-0" />
          Editar
        </Button>
        <Button variant="outline" className="h-11 rounded-xl px-2" onClick={onDuplicar}>
          <CopyPlus className="mr-1.5 h-4 w-4 shrink-0" />
          Duplicar
        </Button>
      </div>

      {/* Inscritos */}
      <section aria-labelledby="gestao-inscritos" className="space-y-3">
        <h3 id="gestao-inscritos" className="text-base font-semibold text-foreground">Inscritos</h3>

        {carregando ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : inscritos.length === 0 ? (
          <p className="rounded-2xl border border-border/70 bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            Ninguém se inscreveu ainda.
          </p>
        ) : (
          <>
            {(gestao?.semPagar || gestao?.semFicha) ? (
              <FilterChips
                label="Filtrar inscritos"
                value={filtro}
                onChange={(v) => setFiltro(v as Filtro)}
                options={[
                  { value: 'todos', label: 'Todos', count: inscritos.length },
                  ...(gestao?.semPagar ? [{ value: 'sem-pagar', label: 'Sem pagar', count: gestao.semPagar }] : []),
                  ...(gestao?.semFicha ? [{ value: 'sem-ficha', label: 'Sem ficha', count: gestao.semFicha }] : []),
                ]}
              />
            ) : null}
            <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/70 bg-card">
              {lista.map((inscrito) => (
                <LinhaInscrito key={inscrito.id} inscrito={inscrito} valorSugerido={cerimonia.valor} />
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Lista de espera (some sozinha quando está vazia) */}
      <div className="-mx-4">
        <ListaEsperaAdmin
          cerimoniaId={cerimonia.id}
          cerimoniaNome={nomeDaCerimonia(cerimonia)}
          vagasLivres={vagasLivres}
        />
      </div>
    </div>
  );
}

function Numero({ valor, rotulo, alerta }: { valor: number; rotulo: string; alerta?: boolean }) {
  return (
    <div>
      <p className={cn('font-display text-xl font-semibold leading-none tabular-nums', alerta ? 'text-warning' : 'text-foreground')}>
        {valor}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{rotulo}</p>
    </div>
  );
}

function LinhaInscrito({ inscrito, valorSugerido }: { inscrito: InscritoGestao; valorSugerido: number | null }) {
  const marcar = useMarcarPagamento();
  const [confirmando, setConfirmando] = useState<null | 'pagar' | 'desfazer'>(null);
  const [valor, setValor] = useState(valorSugerido ? String(valorSugerido / 100) : '');

  const confirmar = () => {
    if (confirmando === 'pagar') {
      const centavos = Math.round(Number(valor.replace(',', '.')) * 100);
      marcar.mutate(
        {
          inscricaoId: inscrito.id,
          pago: true,
          valorCentavos: Number.isFinite(centavos) ? centavos : 0,
          formaPagamento: inscrito.forma_pagamento,
          nomeParticipante: inscrito.nome,
        },
        { onSuccess: () => setConfirmando(null) }
      );
    } else {
      marcar.mutate({ inscricaoId: inscrito.id, pago: false }, { onSuccess: () => setConfirmando(null) });
    }
  };

  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{inscrito.nome}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={cn(PILULA, inscrito.pago ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning')}>
              {inscrito.pago ? 'Pago' : 'Sem pagar'}
            </span>
            <span className="text-xs text-muted-foreground">{formaPagamento(inscrito.forma_pagamento)}</span>
            {!inscrito.temFicha && <span className={cn(PILULA, 'bg-destructive-subtle text-destructive-ink')}>Sem ficha</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {inscrito.telefone && (
            <Button asChild size="icon" variant="ghost" className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground">
              <a
                href={linkWhatsApp(inscrito.telefone)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir WhatsApp de ${inscrito.nome}`}
                title={inscrito.telefone}
              >
                <Phone className="h-4 w-4" />
              </a>
            </Button>
          )}
          {!confirmando &&
            (inscrito.pago ? (
              <Button variant="ghost" className="h-9 rounded-xl px-3 text-xs text-muted-foreground" onClick={() => setConfirmando('desfazer')}>
                Desfazer
              </Button>
            ) : (
              <Button variant="outline" className="h-9 rounded-xl px-3 text-xs" onClick={() => setConfirmando('pagar')}>
                Marcar pago
              </Button>
            ))}
        </div>
      </div>

      {confirmando && (
        <div className="mt-3 rounded-xl bg-muted/60 p-3">
          {confirmando === 'pagar' ? (
            <label className="block text-xs font-medium text-foreground">
              Valor recebido (R$)
              <Input
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className="mt-1.5 h-10 rounded-xl bg-background"
                aria-describedby={`ajuda-${inscrito.id}`}
              />
              <span id={`ajuda-${inscrito.id}`} className="mt-1 block font-normal text-muted-foreground">
                Entra no caixa como pagamento desta inscrição.
              </span>
            </label>
          ) : (
            <p className="text-sm text-foreground">Voltar esta inscrição para “sem pagar”? O lançamento no caixa não é desfeito.</p>
          )}
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" className="h-9 rounded-xl px-3" onClick={() => setConfirmando(null)} disabled={marcar.isPending}>
              Cancelar
            </Button>
            <Button className="h-9 rounded-xl px-3" onClick={confirmar} disabled={marcar.isPending}>
              {marcar.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {confirmando === 'pagar' ? 'Confirmar pagamento' : 'Voltar para sem pagar'}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
