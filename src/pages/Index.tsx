import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowRight, BookOpen, CalendarDays, Clock, Instagram, MessageCircle } from 'lucide-react';
import { ROUTES } from '@/constants';
import { APP_CONFIG } from '@/config/app';

// Dashboard components
import { UpcomingCeremoniesSection } from '@/components/dashboard/UpcomingCeremoniesSection';
import { MyInscriptionsSection } from '@/components/dashboard/MyInscriptionsSection';
import CeremonyReminder from '@/components/dashboard/CeremonyReminder';
import AdminReminders from '@/components/dashboard/AdminReminders';

// Shared components
import { SectionErrorBoundary } from '@/components/shared';
import ConvitePartilhaModal from '@/components/shared/ConvitePartilhaModal';

// Custom hooks
import { useUpcomingCeremonies } from '@/hooks/queries/useUpcomingCeremonies';
import { useMyInscriptions } from '@/hooks/queries/useMyInscriptions';
import FadeIn from '@/components/ui/FadeIn';

/**
 * Ilustrações da casa (public/ilustracoes): um conjunto num só estilo, nas
 * cores do emblema. Cada uma já traz o próprio disco colorido, então não vai
 * dentro de ladrilho: aparece solta, como nos apps de Headspace e Calm.
 */
const ilustra = (nome: string) => `/ilustracoes/${nome}.png`;

const quickActions = [
  { label: 'Cerimônias', img: 'cerimonias', route: ROUTES.CERIMONIAS },
  { label: 'Galeria', img: 'galeria', route: ROUTES.GALERIA },
  { label: 'Partilhas', img: 'partilhas', route: ROUTES.PARTILHAS },
  { label: 'Loja', img: 'loja', route: ROUTES.LOJA },
] as const;

const explorar = [
  { label: 'Cursos', desc: 'Aprofunde seus conhecimentos', img: 'cursos', route: ROUTES.CURSOS },
  { label: 'Guardião', desc: 'Interprete suas visões', img: 'guardiao', route: ROUTES.GUARDIAO_VISOES },
  { label: 'Medicinas', desc: 'Conheça as plantas', img: 'medicinas', route: ROUTES.MEDICINAS },
  { label: 'Estudos', desc: 'Pós-consagração', img: 'estudos', route: ROUTES.ESTUDOS },
] as const;

const dataLocal = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const Index: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [hasAnamnese, setHasAnamnese] = useState<boolean | null>(null);
  const [isAnamneseComplete, setIsAnamneseComplete] = useState<boolean>(true);

  const {
    data: ceremonies = [],
    isLoading: ceremoniesLoading,
    error: ceremoniesError,
  } = useUpcomingCeremonies(3);

  const {
    data: inscriptions = [],
    isLoading: inscriptionsLoading,
    error: inscriptionsError,
  } = useMyInscriptions(user?.id, 1, true);

  useEffect(() => {
    const checkAnamnese = async () => {
      if (!user) return;
      const { data, error } = await supabase
        .from('anamneses')
        .select('id, documento_valor, assinatura')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!error) {
        setHasAnamnese(!!data);
        if (data) {
          setIsAnamneseComplete(!!(data.documento_valor && data.assinatura));
        }
      }
    };

    checkAnamnese();
  }, [user]);

  const anamnesePending = hasAnamnese === false || isAnamneseComplete === false;

  // Próxima cerimônia inscrita (futura)
  const nextUpcomingInscription = React.useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return inscriptions
      .filter(i => dataLocal(i.cerimonia.data) >= today)
      .sort((a, b) => a.cerimonia.data.localeCompare(b.cerimonia.data))[0] ?? null;
  }, [inscriptions]);

  /**
   * O card de cima é o momento da tela: verde fundo (copa), a fogueira da
   * casa à direita e o que falta para a cerimônia. Sem cerimônia marcada,
   * o mesmo card convida para o calendário.
   */
  const ProximaCerimonia = () => {
    if (inscriptionsLoading) {
      return <div className="mb-6 h-[148px] rounded-3xl bg-muted/60 animate-pulse" aria-hidden="true" />;
    }

    const casca = 'relative mb-6 overflow-hidden rounded-3xl bg-canopy p-5 pr-[112px] text-canopy-foreground shadow-[0_8px_24px_-12px_hsl(152_52%_12%/0.55)]';
    const arte = (
      <img
        src={ilustra('cerimonias')}
        alt=""
        width={124}
        height={124}
        className="pointer-events-none absolute -bottom-3 -right-2 h-[124px] w-[124px] select-none"
      />
    );

    if (nextUpcomingInscription) {
      const c = nextUpcomingInscription.cerimonia;
      const date = dataLocal(c.data);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const days = Math.round((date.getTime() - today.getTime()) / 86400000);
      const falta = days === 0 ? 'É hoje' : days === 1 ? 'É amanhã' : `Faltam ${days} dias`;
      const semana = date.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0];
      const dia = `${semana}, ${date.getDate()} de ${date.toLocaleDateString('pt-BR', { month: 'long' })}`;
      const hora = c.horario ? c.horario.slice(0, 5).replace(':00', 'h').replace(':', 'h') : null;

      return (
        <button
          type="button"
          onClick={() => navigate(`${ROUTES.CERIMONIAS}#${c.id}`)}
          className={`${casca} block w-full text-left transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
        >
          {arte}
          <p className="text-sm text-canopy-muted">Sua próxima cerimônia</p>
          <p className="mt-1 text-lg font-semibold leading-snug line-clamp-2">{c.nome || c.medicina_principal || 'Cerimônia'}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-canopy-muted">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="inline-block first-letter:uppercase">{dia}{hora ? ` · ${hora}` : ''}</span>
          </p>
          <span className="mt-3 inline-flex rounded-full bg-sacred-gold px-3 py-1 text-sm font-semibold text-sacred-gold-foreground">
            {falta}
          </span>
        </button>
      );
    }

    return (
      <section aria-labelledby="sem-cerimonia" className={casca}>
        {arte}
        <h2 id="sem-cerimonia" className="text-lg font-semibold leading-snug">Nenhuma cerimônia marcada</h2>
        <p className="mt-1 text-sm leading-relaxed text-canopy-muted">Escolha a próxima no calendário do templo.</p>
        <Button
          onClick={() => navigate(ROUTES.CERIMONIAS)}
          className="mt-4 h-10 rounded-full bg-canopy-foreground px-4 text-canopy hover:bg-canopy-foreground/90"
        >
          Ver o calendário
          <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
        </Button>
      </section>
    );
  };

  const Atalhos = ({ compacto = false }: { compacto?: boolean }) => (
    <nav aria-label="Atalhos" className={compacto ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-4 gap-1'}>
      {quickActions.map(({ label, img, route }) => (
        <button
          key={label}
          type="button"
          onClick={() => navigate(route)}
          className={`group flex flex-col items-center gap-1.5 rounded-2xl py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${compacto ? 'bg-card border border-border/60 py-3 hover:bg-muted/50' : 'hover:bg-muted/40'}`}
        >
          <img
            src={ilustra(img)}
            alt=""
            width={64}
            height={64}
            loading="lazy"
            className={`${compacto ? 'h-12 w-12' : 'h-16 w-16'} transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-active:scale-95`}
          />
          <span className="text-[13px] font-medium text-foreground">{label}</span>
        </button>
      ))}
    </nav>
  );

  const SocialLinks = () => (
    <div className="flex justify-center gap-3">
      <a
        href="https://www.instagram.com/temploxamaniconscienciadivinal"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Instagram do templo"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted active:scale-95"
      >
        <Instagram className="h-5 w-5" />
      </a>
      <a
        href={`https://wa.me/${APP_CONFIG.contacts.whatsappLider}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp do templo"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted active:scale-95"
      >
        <MessageCircle className="h-5 w-5" />
      </a>
    </div>
  );

  const Citacao = () => (
    <blockquote className="text-center text-[15px] italic leading-relaxed text-muted-foreground">
      “A medicina não cura, ela revela. O caminho da cura está dentro de você.”
    </blockquote>
  );

  const tituloSecao = 'text-lg font-semibold text-foreground';

  return (
    <div className="overflow-x-hidden">
      <ConvitePartilhaModal />

      <div className="container max-w-6xl mx-auto px-4 py-5">
        {/* A Home não tem título visível: o card da próxima cerimônia é o
            topo. O <h1> fica para o leitor de tela anunciar onde a pessoa está. */}
        <h1 className="sr-only">Portal do Templo Consciência Divinal</h1>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">

          {/* Coluna principal */}
          <div className="min-w-0 space-y-7">
            <FadeIn>
              <ProximaCerimonia />
              <div className="lg:hidden">
                <Atalhos />
              </div>
            </FadeIn>

            {anamnesePending && (
              <section
                aria-labelledby="ficha-pendente"
                className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-subtle p-4"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h2 id="ficha-pendente" className="text-[15px] font-semibold text-foreground">
                    {hasAnamnese === false ? 'Complete sua ficha de anamnese' : 'Atualize sua ficha'}
                  </h2>
                  <p className="mt-0.5 text-sm leading-relaxed text-foreground/80">
                    {hasAnamnese === false
                      ? 'Para garantir sua segurança nas cerimônias, precisamos conhecer seu histórico de saúde.'
                      : 'Novos requisitos de segurança foram adicionados. Por favor, atualize seus dados.'}
                  </p>
                  <Button onClick={() => navigate(ROUTES.ANAMNESE)} size="sm" className="mt-3 h-9 rounded-full px-4">
                    {hasAnamnese === false ? 'Preencher ficha' : 'Atualizar agora'}
                  </Button>
                </div>
              </section>
            )}

            <CeremonyReminder />

            {isAdmin && <AdminReminders />}

            {/* Próximas cerimônias */}
            <FadeIn delay={60}>
              <section aria-labelledby="proximas">
                <div className="mb-3 flex items-center justify-between">
                  <h2 id="proximas" className={tituloSecao}>Próximas cerimônias</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 -mr-2 text-sm text-primary"
                    onClick={() => navigate(ROUTES.CERIMONIAS)}
                  >
                    Ver todas
                  </Button>
                </div>
                <SectionErrorBoundary
                  sectionTitle="Próximas cerimônias"
                  sectionIcon={<CalendarDays className="h-5 w-5" />}
                  hideHeader={true}
                >
                  <UpcomingCeremoniesSection
                    ceremonies={ceremonies}
                    isLoading={ceremoniesLoading}
                    error={ceremoniesError}
                    hasAnamnese={(hasAnamnese ?? true) && isAnamneseComplete}
                  />
                </SectionErrorBoundary>
              </section>
            </FadeIn>

            {/* Minhas inscrições */}
            {(inscriptions.length > 0 || inscriptionsLoading) && (
              <FadeIn delay={80}>
                <section aria-labelledby="inscricoes">
                  <h2 id="inscricoes" className={`${tituloSecao} mb-3`}>Suas inscrições</h2>
                  <SectionErrorBoundary
                    sectionTitle="Minhas consagrações"
                    sectionIcon={<BookOpen className="h-5 w-5" />}
                    hideHeader={true}
                  >
                    <MyInscriptionsSection
                      inscriptions={inscriptions}
                      isLoading={inscriptionsLoading}
                      error={inscriptionsError}
                    />
                  </SectionErrorBoundary>
                </section>
              </FadeIn>
            )}

            {/* Explore o templo */}
            <FadeIn delay={100}>
              <section aria-labelledby="explore">
                <h2 id="explore" className={`${tituloSecao} mb-3`}>Explore o templo</h2>
                <div className="grid grid-cols-2 gap-3">
                  {explorar.map(({ label, desc, img, route }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => navigate(route)}
                      className="group flex flex-col items-start rounded-2xl border border-border/70 bg-card p-4 text-left transition-all hover:border-border hover:shadow-[0_6px_18px_-10px_hsl(160_30%_10%/0.35)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <img
                        src={ilustra(img)}
                        alt=""
                        width={56}
                        height={56}
                        loading="lazy"
                        className="h-14 w-14 transition-transform duration-300 ease-out group-hover:-translate-y-0.5"
                      />
                      <span className="mt-3 text-[15px] font-semibold leading-tight text-foreground">{label}</span>
                      <span className="mt-0.5 text-sm leading-snug text-muted-foreground">{desc}</span>
                    </button>
                  ))}
                </div>
              </section>
            </FadeIn>

            {/* Celular: frase e redes */}
            <FadeIn delay={120}>
              <div className="lg:hidden space-y-5 px-2 pb-4 pt-2">
                <Citacao />
                <SocialLinks />
              </div>
            </FadeIn>
          </div>

          {/* Lateral no computador */}
          <aside className="hidden lg:flex flex-col gap-6 sticky top-20">
            <section aria-labelledby="atalhos-desk">
              <h2 id="atalhos-desk" className="mb-2 text-sm font-semibold text-foreground">Acesso rápido</h2>
              <Atalhos compacto />
            </section>

            {inscriptions.length > 0 && (
              <section aria-labelledby="jornada" className="rounded-2xl border border-border/70 bg-card p-4">
                <h2 id="jornada" className="text-sm font-semibold text-foreground">Sua jornada</h2>
                <p className="mt-2 text-3xl font-semibold leading-none text-primary tabular-nums">{inscriptions.length}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {inscriptions.length === 1 ? 'inscrição registrada' : 'inscrições registradas'}
                </p>
              </section>
            )}

            <div className="rounded-2xl bg-muted/50 p-5">
              <Citacao />
            </div>

            <section aria-labelledby="comunidade">
              <h2 id="comunidade" className="mb-3 text-center text-sm font-semibold text-foreground">Comunidade</h2>
              <SocialLinks />
            </section>
          </aside>

        </div>
      </div>
    </div>
  );
};

export default Index;
