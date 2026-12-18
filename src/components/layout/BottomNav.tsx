import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Calendar, Image, Grid2x2, LogOut, Heart, Sun, Moon, Info, HelpCircle } from 'lucide-react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { useTheme } from '@/components/theme-provider';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/constants';
import { getAllNavItems } from '@/constants/navigation';

// Um estilo só para "você está aqui", igual à sidebar. Antes cada aba tinha
// a sua cor (ouro, azul, marrom) e o menu "Mais" virava uma paleta de amostras.
const ATIVO = { pilula: 'bg-primary/12', icone: 'text-primary', rotulo: 'text-primary font-semibold' };

const MAIN_TABS = [
  { icon: Home, label: 'Início', path: ROUTES.HOME },
  { icon: Calendar, label: 'Cerimônias', path: ROUTES.CERIMONIAS },
  { icon: Image, label: 'Galeria', path: ROUTES.GALERIA },
] as const;

const MAIN_TAB_PATHS = new Set<string>([ROUTES.HOME, ROUTES.CERIMONIAS, ROUTES.GALERIA]);

interface BottomNavProps {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  onSignOut: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ isAdmin, isSuperAdmin, onSignOut }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  const allNavItems = getAllNavItems(isAdmin, isSuperAdmin);
  const moreItems = allNavItems.filter((item) => !MAIN_TAB_PATHS.has(item.path));
  const isMoreActive = moreItems.some((item) => item.path === location.pathname);

  const handleMoreItemClick = (path: string) => {
    navigate(path);
    setMoreOpen(false);
  };

  const handleSignOut = () => {
    setMoreOpen(false);
    onSignOut();
  };

  const handleEmergency = () => {
    navigate(ROUTES.EMERGENCIA);
    setMoreOpen(false);
  };

  return (
    <>
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-t border-border/40 shadow-[0_-4px_24px_rgba(0,0,0,0.08)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-around h-16 px-1">
          {MAIN_TABS.map(({ icon: Icon, label, path }) => {
            const isActive = location.pathname === path;
            return (
              <button
                key={path}
                onClick={() => navigate(path)}
                aria-current={isActive ? 'page' : undefined}
                className="flex flex-col items-center gap-0.5 min-w-[72px] py-2 group"
              >
                <div
                  className={cn(
                    'w-14 h-8 rounded-full flex items-center justify-center transition-colors duration-200',
                    isActive ? ATIVO.pilula : 'group-active:bg-muted'
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn('w-5 h-5 transition-colors duration-200', isActive ? ATIVO.icone : 'text-muted-foreground')}
                    strokeWidth={isActive ? 2.25 : 1.75}
                  />
                </div>
                <span
                  className={cn(
                    'text-[11px] transition-colors duration-200',
                    isActive ? ATIVO.rotulo : 'font-medium text-muted-foreground'
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}

          {/* Mais */}
          <button
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-label="Mais destinos do portal"
            className="flex flex-col items-center gap-0.5 min-w-[72px] py-2 group"
          >
            <div
              className={cn(
                'w-14 h-8 rounded-full flex items-center justify-center transition-colors duration-200',
                isMoreActive ? ATIVO.pilula : 'group-active:bg-muted'
              )}
            >
              <Grid2x2
                aria-hidden="true"
                className={cn('w-5 h-5 transition-colors duration-200', isMoreActive ? ATIVO.icone : 'text-muted-foreground')}
                strokeWidth={isMoreActive ? 2.25 : 1.75}
              />
            </div>
            <span
              className={cn(
                'text-[11px] transition-colors duration-200',
                isMoreActive ? ATIVO.rotulo : 'font-medium text-muted-foreground'
              )}
            >
              Mais
            </span>
          </button>
        </div>
      </nav>

      {/* More Drawer */}
      <Drawer open={moreOpen} onOpenChange={setMoreOpen}>
        <DrawerContent>
          <DrawerHeader className="pb-3 pt-2">
            <DrawerTitle className="text-base">Menu</DrawerTitle>
          </DrawerHeader>

          <div className="px-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)' }}>
            {/* Nav grid */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              {moreItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    onClick={() => handleMoreItemClick(item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex min-h-[76px] flex-col items-center justify-center gap-2 p-3 rounded-2xl transition-colors duration-150',
                      isActive ? ATIVO.pilula : 'bg-muted/50 active:bg-muted'
                    )}
                  >
                    <item.icon
                      aria-hidden="true"
                      className={cn('w-6 h-6', isActive ? ATIVO.icone : 'text-foreground/70')}
                      strokeWidth={isActive ? 2.25 : 1.75}
                    />
                    <span className={cn(
                      'text-xs text-center leading-tight',
                      isActive ? ATIVO.rotulo : 'font-medium text-foreground/80'
                    )}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="h-px bg-border/60 mb-3" />

            {/* Actions row */}
            <div className="flex items-center gap-2">
              {/* Emergency */}
              <button
                onClick={handleEmergency}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-destructive-subtle text-destructive-ink active:bg-destructive/20 transition-colors"
              >
                <Heart className="w-5 h-5 fill-current" />
                <span className="font-medium text-sm">Emergência</span>
              </button>

              {/* Sobre Nós */}
              <button
                onClick={() => { navigate(ROUTES.SOBRE_NOS); setMoreOpen(false); }}
                className="flex items-center justify-center w-12 h-12 rounded-xl bg-muted/50 text-muted-foreground active:bg-muted transition-colors"
                aria-label="Sobre Nós"
              >
                <Info className="w-5 h-5" />
              </button>

              {/* FAQ */}
              <button
                onClick={() => { navigate(ROUTES.FAQ); setMoreOpen(false); }}
                className="flex items-center justify-center w-12 h-12 rounded-xl bg-muted/50 text-muted-foreground active:bg-muted transition-colors"
                aria-label="FAQ"
              >
                <HelpCircle className="w-5 h-5" />
              </button>

              {/* Theme toggle */}
              <button
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="flex items-center justify-center w-12 h-12 rounded-xl bg-muted/50 text-muted-foreground active:bg-muted transition-colors"
                aria-label="Alternar tema"
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              {/* Sign out */}
              <button
                onClick={handleSignOut}
                className="flex items-center justify-center w-12 h-12 rounded-xl bg-destructive-subtle text-destructive-ink active:bg-destructive/20 transition-colors"
                aria-label="Sair"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
};

export default BottomNav;
