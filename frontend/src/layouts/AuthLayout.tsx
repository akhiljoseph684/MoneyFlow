import React from 'react';
import { Wallet } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col justify-center items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[420px]">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-navy-800 text-white flex items-center justify-center shadow-card mb-4">
            <Wallet className="w-6 h-6" strokeWidth={2.2} />
          </div>
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 mb-1.5">
            MoneyFlow
          </span>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 sm:p-7">
          {children}
        </div>
      </div>
    </div>
  );
};
