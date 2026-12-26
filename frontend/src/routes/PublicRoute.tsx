import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { FullPageSpinner } from '../components/ui/Feedback';
import { useAppSelector } from '../store/hooks';

export const PublicRoute: React.FC = () => {
  const { isAuthenticated, isInitialized } = useAppSelector((state) => state.auth);

  if (!isInitialized) {
    return <FullPageSpinner label="Loading MoneyFlow..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};
