import { createFileRoute, Outlet } from "@tanstack/react-router";

// Layout route: apenas renderiza o filho ativo (index ou $slug)
export const Route = createFileRoute("/produtos")({
  component: () => <Outlet />,
});
