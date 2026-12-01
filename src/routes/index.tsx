import { createFileRoute, redirect } from "@tanstack/react-router";

// The Pricing Management app is the default landing page.
// Rebate modelling (/rebate-modeling) and reports (/reports) belong to the Rebate Management app; see APPS in AppShell.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/pricing" });
  },
});
