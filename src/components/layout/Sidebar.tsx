import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getNavGroups, NavItem } from '@/constants/navigation';
import { useCheckPermissao } from '@/components/auth/PermissionGate';
import { ROUTES } from '@/constants';

interface SidebarProps {
  isAdmin: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onSignOut: () => void;
}

// Um estilo só para o item ativo. Antes cada rota pintava o seu (verde, ouro,
// azul, marrom) e o Guardião vinha em vermelho, a cor de erro: a barra parecia
// um painel de avisos. Agora a cor diz só "você está aqui".
const NavButton: React.FC<{
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
  onClick: () => void;
}> = ({ item, isActive, collapsed, onClick }) => {
  const button = (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex h-10 w-full items-center gap-3 rounded-xl text-sm transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        collapsed ? 'justify-center px-0' : 'px-3',
        isActive
          ? 'bg-primary/10 font-semibold text-primary'
          : 'font-medium text-foreground/80 hover:bg-muted hover:text-foreground'
      )}
      onClick={onClick}
    >
      <item.icon
        aria-hidden="true"
        strokeWidth={isActive ? 2.25 : 1.75}
        className={cn('h-5 w-5 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')}
      />
      {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
    </button>
  );

  if (collapsed) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={10}>
          {item.label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return button;
};

export const Sidebar: React.FC<SidebarProps> = ({
  isAdmin,
  collapsed,
  onToggle,
  onSignOut,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isSuperAdmin } = useCheckPermissao();
  const navGroups = getNavGroups(isAdmin, isSuperAdmin());

  return (
    <TooltipProvider>
      <aside
        className={cn(
          'fixed left-0 top-0 z-40 h-screen border-r border-border bg-background transition-all duration-300',
          collapsed ? 'w-16' : 'w-56'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header - h-14 para alinhar com topbar */}
          <div
            className={cn(
              'flex h-14 items-center border-b border-border',
              collapsed ? 'justify-center px-2' : 'justify-start px-4'
            )}
          >
            {/* Recolhida, a barra mostrava as letras "CD" numa caixinha. Um
                templo com emblema próprio se apresenta pelo emblema. */}
            <img
              src="/emblema.png"
              alt=""
              width={32}
              height={32}
              className="w-8 h-8 object-contain shrink-0"
            />
            {!collapsed && (
              <div className="flex flex-col leading-tight ml-2.5">
                <span className="font-display text-base font-semibold tracking-wide text-primary">
                  Consciência
                </span>
                <span className="font-display text-[11px] font-medium tracking-widest text-muted-foreground">
                  DIVINAL
                </span>
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex-1 overflow-y-auto px-2 py-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <nav aria-label="Navegação principal" className="flex flex-col gap-0.5">
              {navGroups.map((group, groupIndex) => (
                <React.Fragment key={group.label}>
                  {/* Separator between groups (except first) */}
                  {groupIndex > 0 && <div className={cn('h-px bg-border/70', collapsed ? 'mx-2 my-3' : 'mx-3 mb-2 mt-4')} />}

                  {/* Group label (only when expanded) */}
                  {!collapsed && (
                    <span className="px-3 pb-1 text-xs font-medium text-muted-foreground">
                      {group.label}
                    </span>
                  )}

                  {/* Group items */}
                  {group.items.map((item) => (
                    <NavButton
                      key={item.path}
                      item={item}
                      isActive={location.pathname === item.path}
                      collapsed={collapsed}
                      onClick={() => navigate(item.path)}
                    />
                  ))}
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Footer */}
          <div className="border-t border-border p-2">
            {/* Toggle Button */}
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                'w-full justify-center h-9 text-muted-foreground hover:text-foreground',
                !collapsed && 'justify-start px-3 gap-3'
              )}
              onClick={onToggle}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Recolher</span>
                </>
              )}
            </Button>

            {/* Sign Out */}
            {collapsed ? (
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-center h-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={onSignOut}
                  >
                    <LogOut className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={10}>
                  Sair
                </TooltipContent>
              </Tooltip>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start px-3 gap-3 h-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={onSignOut}
              >
                <LogOut className="w-4 h-4" />
                <span>Sair</span>
              </Button>
            )}
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
};

export default Sidebar;
