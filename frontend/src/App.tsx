import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Show, SignIn, SignUp, useAuth } from "@clerk/react";
import { Toaster } from "@/components/ui/sonner";
import { SpeedInsights } from "@vercel/speed-insights/react";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import AppLayout from "@/components/layout/AppLayout";
import { setTokenGetter } from "@/lib/api";
import Dashboard from "@/pages/Dashboard";
import Obras from "@/pages/Obras";
import ObraDetail from "@/pages/ObraDetail";
import Orcamentos from "@/pages/Orcamentos";
import OrcamentoEditor from "@/pages/OrcamentoEditor";
import OrcamentoPrint from "@/pages/OrcamentoPrint";
import Estoque from "@/pages/Estoque";
import Gastos from "@/pages/Gastos";
import ContasPagar from "@/pages/ContasPagar";
import ContasReceber from "@/pages/ContasReceber";
import Financas from "@/pages/Financas";
import Clientes from "@/pages/Clientes";
import MenuPage from "@/pages/MenuPage";
import AuthPage from "@/pages/AuthPage";

function Protected() {
  const { getToken } = useAuth();
  setTokenGetter(() => getToken());
  return (
    <>
      <Show when="signed-in"><Outlet /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}

export default function App() {
  return (
    <>
      <ClerkAuthProvider>
        <Routes>
          <Route path="/sign-in/*" element={<AuthPage><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></AuthPage>} />
          <Route path="/sign-up/*" element={<AuthPage><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></AuthPage>} />
          <Route element={<Protected />}>
            <Route path="/orcamentos/:id/imprimir" element={<OrcamentoPrint />} />
            <Route element={<AppLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/obras" element={<Obras />} />
              <Route path="/obras/:id" element={<ObraDetail />} />
              <Route path="/orcamentos" element={<Orcamentos />} />
              <Route path="/orcamentos/novo" element={<OrcamentoEditor />} />
              <Route path="/orcamentos/:id" element={<OrcamentoEditor />} />
              <Route path="/estoque" element={<Estoque />} />
              <Route path="/gastos" element={<Gastos />} />
              <Route path="/pagar" element={<ContasPagar />} />
              <Route path="/receber" element={<ContasReceber />} />
              <Route path="/financas" element={<Financas />} />
              <Route path="/clientes" element={<Clientes />} />
              <Route path="/menu" element={<MenuPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ClerkAuthProvider>
      <Toaster richColors />
      <SpeedInsights />
    </>
  );
}
