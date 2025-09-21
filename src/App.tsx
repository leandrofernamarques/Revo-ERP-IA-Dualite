import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { ClientsPage } from '@/pages/clients';
import { AuthPage } from '@/pages/auth';
import { isFeatureEnabled } from '@/features/feature-flags';
import { Loader2 } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function FeatureFlagGuard({ children }: { children: JSX.Element }) {
  if (!isFeatureEnabled('feature.clients')) {
    return (
      <div className="min-h-screen glass flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Feature Desabilitada</h1>
          <p className="text-muted-foreground">A funcionalidade de clientes está offline.</p>
        </div>
      </div>
    );
  }
  return children;
}

function AppRoutes() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/auth" element={!session ? <AuthPage /> : <Navigate to="/" />} />
      <Route 
        path="/" 
        element={
          session ? (
            <FeatureFlagGuard>
              <ClientsPage />
            </FeatureFlagGuard>
          ) : (
            <Navigate to="/auth" />
          )
        } 
      />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <AppRoutes />
        </Router>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
