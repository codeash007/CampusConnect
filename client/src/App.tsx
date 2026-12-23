import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { useEffect } from "react";
import { toast } from "sonner";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { loginErrorMessage } from "./const";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

function AppRoute() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith("/app/") || path === "/admin") {
      window.setTimeout(() => setLocation(path), 0);
    }
  }, [setLocation]);
  return <Home />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={AppRoute} />
      <Route path="/app/:rest*" component={AppRoute} />
      <Route path="/admin" component={AppRoute} />
      <Route path="/terms" component={AppRoute} />
      <Route path="/privacy" component={AppRoute} />
      <Route path="/safety" component={AppRoute} />
      <Route path="/help" component={AppRoute} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  useEffect(() => {
    const message = loginErrorMessage();
    if (message) toast.error(message);
  }, []);
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
