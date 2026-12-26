import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppLayout } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { PublicRoute } from './routes/PublicRoute';
import { configureApiAuth, performRefresh } from './services/api';
import { store } from './store';
import { clearCredentials, setCredentials } from './store/authSlice';
import { resetMoneyState } from './store/moneySlice';

// Wire Axios auth interceptors directly to the in-memory Redux store
configureApiAuth({
  getAccessToken: () => store.getState().auth.accessToken,
  onTokenRefreshed: (payload) => {
    store.dispatch(setCredentials(payload));
  },
  onAuthFailure: () => {
    store.dispatch(clearCredentials());
    store.dispatch(resetMoneyState());
  },
});

export const App: React.FC = () => {
  useEffect(() => {
    // Restore authenticated session seamlessly from the 120-day HttpOnly refresh cookie.
    // performRefresh() is single-flight so React StrictMode double-mounts won't rotate twice.
    void performRefresh();
  }, []);

  return (
    <BrowserRouter>
      <ToastContainer />
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Protected Application Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Default Redirect */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
