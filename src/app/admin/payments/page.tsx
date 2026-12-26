import React from 'react';
import { getAdminPayments, getIntegrationEnvironmentStatus } from '../actions';
import { PaymentsClient } from './payments-client';

export const metadata = {
  title: 'Payments Audit | AESTHIQUE Admin',
};

export default async function AdminPaymentsPage() {
  const [payments, envStatus] = await Promise.all([
    getAdminPayments(),
    getIntegrationEnvironmentStatus(),
  ]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="border-b border-[#E9DFD2] pb-6">
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
          Financial Gateway Audit
        </span>
        <h1 className="font-editorial text-3xl font-bold text-[#30251F]">
          Payments & Transactions
        </h1>
        <p className="text-xs text-[#30251F]/70 mt-1">
          Server-verified Razorpay signatures, payment capture records, and reconciliation audit trails.
        </p>
      </div>

      <PaymentsClient
        initialPayments={payments}
        razorpayConfigured={envStatus.razorpayConfigured}
      />
    </div>
  );
}
