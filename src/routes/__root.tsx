import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, HeadContent, Scripts } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { AppErrorPage, NotFoundPage } from "@/components/ErrorPage";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Rebate Ninja" },
      {
        name: "description",
        content: "Rebate Ninja: rebate modelling, reporting and pricing management",
      },
      { property: "og:title", content: "Rebate Ninja" },
      { property: "og:description", content: "Rebate modelling, reporting and pricing management" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: AppErrorPage,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {/* WCAG 2.4.1: first focusable element skips the navigation */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-strong focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-foreground"
        >
          Skip to main content
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Phones get toasts at the bottom (in thumb reach, not covering the top bar); larger screens top-right. */
function useToastPosition() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639.98px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone ? "bottom-center" : "top-right";
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const toastPosition = useToastPosition();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      {/* The single app-wide toaster (system status feedback). */}
      {/* Larger screens: just below the 72px top bar, so toasts never cover search, alerts or the account menu. */}
      <Toaster
        position={toastPosition}
        offset={{ top: 80, right: 24 }}
        mobileOffset={{ bottom: 16, left: 16, right: 16 }}
        richColors
        closeButton
      />
    </QueryClientProvider>
  );
}
