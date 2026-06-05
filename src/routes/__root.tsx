import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { MotionConfig, motion } from "framer-motion";
import { Compass, Home } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { AuroraBackground } from "@/components/AuroraBackground";
import { UnitsProvider } from "@/lib/units";
import { SavedLocationsProvider } from "@/lib/saved-locations";

import appCss from "../styles.css?url";

// A small "lost satellite" — a glowing aurora orb with a dot orbiting it.
// The orbit uses Framer (so it honours reduced-motion via MotionConfig); the
// float/pulse are CSS and are neutralised by the reduced-motion media query.
function LostOrb() {
  return (
    <div className="relative mx-auto h-40 w-40">
      <div className="absolute inset-0 rounded-full bg-aurora opacity-25 blur-2xl animate-float" />
      <div
        className="absolute inset-4 rounded-full shadow-glow animate-float"
        style={{
          background:
            "radial-gradient(circle at 32% 28%, oklch(0.92 0.05 200) 0%, oklch(0.78 0.17 200) 30%, oklch(0.55 0.2 280) 70%, oklch(0.3 0.12 280) 100%)",
        }}
      />
      <motion.div
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
      >
        <span className="absolute -top-1 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_4px_oklch(0.9_0.05_200_/_0.7)]" />
      </motion.div>
    </div>
  );
}

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

function NotFoundComponent() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <AuroraBackground />
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 w-full max-w-md text-center"
      >
        <motion.div variants={itemVariants}>
          <LostOrb />
        </motion.div>
        <motion.h1
          variants={itemVariants}
          className="mt-6 font-display text-7xl leading-none text-aurora"
        >
          404
        </motion.h1>
        <motion.h2 variants={itemVariants} className="mt-3 font-display text-2xl">
          Lost in orbit
        </motion.h2>
        <motion.p
          variants={itemVariants}
          className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground"
        >
          This coordinate isn't on our map. Let's get you back to solid ground.
        </motion.p>
        <motion.div variants={itemVariants} className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-aurora px-6 py-3 text-sm font-medium text-primary-foreground shadow-glow transition-transform hover:scale-[1.02]"
          >
            <Home className="h-4 w-4" />
            Back to Atlas
          </Link>
          <Link
            to="/explore"
            search={{ lat: 35.6762, lon: 139.6503, name: "Tokyo, Japan" }}
            className="inline-flex items-center gap-2 rounded-full glass px-6 py-3 text-sm transition-colors hover:bg-white/10"
          >
            <Compass className="h-4 w-4" />
            Explore the globe
          </Link>
        </motion.div>
      </motion.div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <AuroraBackground />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="glass relative z-10 w-full max-w-md rounded-3xl p-8 text-center shadow-card"
      >
        <h1 className="font-display text-2xl">This page didn't load</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center gap-2 rounded-full bg-aurora px-6 py-3 text-sm font-medium text-primary-foreground shadow-glow transition-transform hover:scale-[1.02]"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-full glass px-6 py-3 text-sm transition-colors hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            Go home
          </a>
        </div>
      </motion.div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#0b0d1a" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Atlas" },
      { title: "Atlas — A 3D Weather Atlas" },
      {
        name: "description",
        content:
          "Explore weather, marine conditions, and nearby places anywhere on Earth — through a cinematic interactive globe.",
      },
      { property: "og:title", content: "Atlas — A 3D Weather Atlas" },
      {
        property: "og:description",
        content:
          "Explore weather, marine conditions, and nearby places anywhere on Earth — through a cinematic interactive globe.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Atlas — A 3D Weather Atlas" },
      {
        name: "twitter:description",
        content:
          "Explore weather, marine conditions, and nearby places anywhere on Earth — through a cinematic interactive globe.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0db32179-e444-46b0-8b01-aa465362db14/id-preview-96a6a777--df43bd37-4fb3-421f-9e5e-5390fa1a8199.lovable.app-1778613106966.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0db32179-e444-46b0-8b01-aa465362db14/id-preview-96a6a777--df43bd37-4fb3-421f-9e5e-5390fa1a8199.lovable.app-1778613106966.png",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/icon.svg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@300;400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Register the service worker for installability + offline shell (prod only).
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const register = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <UnitsProvider>
          <SavedLocationsProvider>
            <Outlet />
            <Toaster position="top-center" />
          </SavedLocationsProvider>
        </UnitsProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
