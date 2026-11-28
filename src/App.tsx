import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ParentApp from "./pages/ParentApp";

/**
 * Repo ini hanya Parent App (port 5185).
 * Root `/` langsung menampilkan Parent App (tanpa wajib /parent-app).
 * Backend bersama tetap di `supabase/` — jangan dihapus.
 */
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ParentApp />} />
        <Route path="/parent-app" element={<Navigate to="/" replace />} />
        <Route path="/parent-app/*" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
