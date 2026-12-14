import { useCallback, useEffect, useState } from "react";
import { AgendaPage } from "./features/agenda/AgendaPage";
import { ReceptionDemoPage } from "./features/reception-demo/ReceptionDemoPage";

const RECEPTION_DEMO_PATH = "/demo/recepcion";

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function App() {
  const [pathname, setPathname] = useState(() =>
    normalizePath(window.location.pathname),
  );

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateTo = useCallback((nextPath: string) => {
    const normalized = normalizePath(nextPath);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history.pushState(null, "", normalized);
    }
    setPathname(normalized);
  }, []);

  if (pathname === RECEPTION_DEMO_PATH) {
    return <ReceptionDemoPage onExitDemo={() => navigateTo("/")} />;
  }

  return (
    <AgendaPage onOpenReceptionDemo={() => navigateTo(RECEPTION_DEMO_PATH)} />
  );
}

export default App;
