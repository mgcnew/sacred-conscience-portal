import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Mail, CalendarHeart, BookOpen, MessageCircleHeart } from 'lucide-react';

const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

const Auth: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, resetPassword, signInWithGoogle } = useAuth();

  const [isLoading, setIsLoading] = useState(false);
  const [view, setView] = useState<'login' | 'reset'>('login');
  const [resetEmail, setResetEmail] = useState('');

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  // Seguir tema do sistema na página de auth
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains('dark');
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.remove('dark', 'light');
    root.classList.add(systemDark ? 'dark' : 'light');
    return () => {
      root.classList.remove('dark', 'light');
      root.classList.add(hadDark ? 'dark' : 'light');
    };
  }, []);

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, navigate, from]);

  // Reseta loading quando o browser restaura a página do bfcache
  // (usuário cancelou no Google e voltou com o botão Voltar)
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setIsLoading(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    const { error } = await signInWithGoogle();
    if (error) {
      toast.error('Erro no login com Google', { description: error.message });
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) { toast.error('Digite seu email'); return; }
    setIsLoading(true);
    const { error } = await resetPassword(resetEmail);
    setIsLoading(false);
    if (error) toast.error('Erro', { description: error.message });
    else {
      toast.success('Email enviado', { description: 'Verifique sua caixa de entrada.' });
      setView('login');
      setResetEmail('');
    }
  };

  // Foco visível igual em todos os botões feitos à mão desta tela.
  const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

  return (
    <div className="min-h-[100dvh] flex flex-col items-center bg-background px-5 pt-14 pb-8 sm:justify-center sm:pt-10">
      <div className="w-full max-w-sm motion-safe:animate-fade-in-up">

        {/* Emblema + nome. É a única tela em que o emblema tem a atenção
            toda; sem sombra em volta, o desenho já tem contorno próprio. */}
        <header className="text-center">
          <img
            src="/emblema.png"
            alt="Emblema do templo Consciência Divinal: a árvore com os quatro guardiões"
            width={104}
            height={104}
            className="w-[104px] h-[104px] mx-auto object-contain"
          />
          <h1 className="font-body text-[26px] font-semibold tracking-[-0.01em] text-foreground mt-5 text-balance">
            Consciência Divinal
          </h1>
          <p className="text-muted-foreground text-[15px] mt-1.5">
            Portal de Medicinas e Cerimônias Sagradas
          </p>
        </header>

        {/* ── VIEW: LOGIN ── */}
        {view === 'login' && (
          <>
            <section
              aria-labelledby="auth-title"
              className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_-12px_hsl(var(--foreground)/0.12)]"
            >
              <h2 id="auth-title" className="font-body text-center text-lg font-semibold text-foreground">
                Bem-vindo(a)
              </h2>
              <p className="text-center text-sm text-muted-foreground mt-1.5 leading-relaxed text-balance">
                Entre com sua conta Google para acessar o portal.
              </p>

              {/* O botão segue o padrão do Google: fundo claro, logo colorido,
                  nos dois temas. */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                aria-busy={isLoading}
                className={`mt-6 w-full flex items-center justify-center gap-3 h-12 px-4 rounded-xl bg-white text-[#1f1f1f] font-semibold text-[15px] border border-[#dadce0] shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:bg-[#f8faf9] hover:shadow-[0_2px_8px_-2px_rgba(0,0,0,0.12)] active:scale-[0.99] transition-[background-color,box-shadow,transform] duration-150 disabled:cursor-wait ${focusRing}`}
              >
                {isLoading
                  ? <><Loader2 className="h-5 w-5 animate-spin text-[#5f6368]" /><span>Abrindo o Google…</span></>
                  : <><GoogleIcon /><span>Continuar com Google</span></>
                }
              </button>

              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => setView('reset')}
                  className={`text-sm font-medium text-primary rounded-md px-2 py-1 hover:underline underline-offset-4 ${focusRing}`}
                >
                  Esqueci meu acesso
                </button>
              </div>
            </section>

            {/* O que há do lado de dentro, para quem chega agora. */}
            <ul className="mt-7 space-y-3.5" aria-label="O que você encontra no portal">
              {[
                { icon: CalendarHeart, text: 'Inscrição em cerimônias e anamnese' },
                { icon: BookOpen, text: 'Estudos, cursos e biblioteca' },
                { icon: MessageCircleHeart, text: 'Guardião das Visões, para consagrados' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3.5 text-[15px] text-foreground/85">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>

            <p className="mt-8 text-center text-sm italic leading-relaxed text-muted-foreground px-2 text-balance">
              “Quem sabe o Criador não trouxe você aqui pra tomar uma xícara de chá conosco.”
            </p>
          </>
        )}

        {/* ── VIEW: RECUPERAR ACESSO ── */}
        {view === 'reset' && (
          <section
            aria-labelledby="reset-title"
            className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_-12px_hsl(var(--foreground)/0.12)]"
          >
            <button
              type="button"
              onClick={() => setView('login')}
              className={`-ml-2 -mt-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${focusRing}`}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Voltar
            </button>

            <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Mail className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2 id="reset-title" className="font-body mt-4 text-lg font-semibold text-foreground">Recuperar acesso</h2>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
              Digite o email da sua conta e enviaremos um link para você voltar a entrar.
            </p>

            <form onSubmit={handleResetPassword} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-email" className="text-sm">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="seu@email.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  disabled={isLoading}
                  autoFocus
                  className="h-11 rounded-xl"
                />
              </div>
              <Button type="submit" className="w-full h-12 rounded-xl text-[15px]" disabled={isLoading} aria-busy={isLoading}>
                {isLoading
                  ? <><Loader2 className="h-4 w-4 animate-spin" />Enviando…</>
                  : 'Enviar link de recuperação'}
              </Button>
            </form>
          </section>
        )}

      </div>

      <p className="mt-auto pt-10 w-full max-w-sm text-center text-xs leading-relaxed text-muted-foreground text-balance">
        Ao continuar, você concorda com nossos termos de uso e política de privacidade.
      </p>
    </div>
  );
};

export default Auth;
