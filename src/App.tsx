import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ParentApp from "./pages/ParentApp";

/**
 * Repo ini hanya Parent App (port 5185).
 * UI dashboard staff/CS/coach ada di app terpisah.
 * Backend bersama tetap di `supabase/` (migrations + manual SQL) — jangan dihapus.
 */
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/parent-app" element={<ParentApp />} />
        <Route path="/parent-app/*" element={<Navigate to="/parent-app" replace />} />
        <Route path="/" element={<Navigate to="/parent-app" replace />} />
        <Route path="*" element={<Navigate to="/parent-app" replace />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
