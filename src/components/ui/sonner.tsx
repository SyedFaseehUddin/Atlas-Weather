import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Toasts styled to match Atlas's glass/aurora system: a translucent deep-space
 * panel with blur, hairline border and the card shadow, a display-font title,
 * an aurora action button, and per-type icon colours drawn from the theme.
 */
const Toaster = (props: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast !rounded-2xl !border !border-white/10 !bg-[oklch(0.2_0.035_270_/_0.92)] !text-foreground !shadow-card !backdrop-blur-xl !backdrop-saturate-150 !font-sans",
          title: "!font-display !tracking-tight",
          description: "!text-muted-foreground",
          actionButton: "!bg-aurora !text-primary-foreground !rounded-full !font-medium",
          cancelButton: "!bg-white/10 !text-muted-foreground !rounded-full",
          closeButton:
            "!bg-[oklch(0.24_0.035_270)] !border-white/10 !text-muted-foreground hover:!text-foreground",
          loader: "!text-primary",
          success: "[&_[data-icon]]:!text-[oklch(0.82_0.16_160)]",
          error: "[&_[data-icon]]:!text-[oklch(0.7_0.21_25)]",
          warning: "[&_[data-icon]]:!text-[oklch(0.85_0.17_85)]",
          info: "[&_[data-icon]]:!text-primary",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
