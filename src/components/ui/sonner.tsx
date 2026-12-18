import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      // No topo: embaixo o aviso ficava por cima da barra de navegação.
      position="top-center"
      toastOptions={{
        classNames: {
          // Aviso flutuante no padrão das janelas: cartão da casa, canto de
          // 16px, título em peso de texto e o ícone na cor do estado.
          toast:
            "group toast font-body gap-3 rounded-2xl px-4 py-3.5 group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border-border/70 group-[.toaster]:shadow-[0_12px_32px_-12px_hsl(160_30%_5%/0.35)]",
          title: "text-[15px] font-semibold leading-snug",
          description: "group-[.toast]:text-muted-foreground text-sm leading-snug",
          icon: "self-start mt-0.5",
          success: "[&_[data-icon]]:text-success",
          error: "[&_[data-icon]]:text-destructive",
          warning: "[&_[data-icon]]:text-warning",
          info: "[&_[data-icon]]:text-info",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:rounded-lg group-[.toast]:font-semibold",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground group-[.toast]:rounded-lg",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
