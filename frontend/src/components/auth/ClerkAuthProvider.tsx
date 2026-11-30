import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { dark } from "@clerk/ui/themes";
import { ptBR } from "@clerk/localizations";

const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#FF9F1C",
    colorPrimaryForeground: "#000000",
    colorBackground: "#161B22",
    colorForeground: "#F0F6FC",
    colorInput: "#0D1117",
    colorInputForeground: "#F0F6FC",
    colorBorder: "#30363D",
    fontFamily: "'Plus Jakarta Sans Variable', sans-serif",
    borderRadius: "0.75rem",
  },
  captcha: { theme: "dark" as const },
};

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? "";

interface ClerkConfig { enabled: boolean; publishable_key: string; proxy_url: string }

// Starts Clerk from the backend's runtime config, so deploy's live keys need no rebuild.
export default function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = (await (await fetch(`${BACKEND_URL}/api/clerk/config`)).json()) as ClerkConfig;
        if (cfg.enabled) { if (!cancelled) setConfig(cfg); return; }
      } catch { /* retry */ }
      if (cancelled) return;
      if (attempt >= 20) { setUnavailable(true); return; }
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (unavailable) return <p style={{ padding: 24 }}>Login indisponível no momento. Atualize a página para tentar novamente.</p>;
  if (!config) return null;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      localization={ptBR}
      routerPush={(to: string) => navigate(to)}
      routerReplace={(to: string) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
