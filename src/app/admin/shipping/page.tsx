import React from 'react';
import { getAdminShipments, getIntegrationEnvironmentStatus } from '../actions';
import { ShippingClient } from './shipping-client';

export const metadata = {
  title: 'Shipping Logistics | AESTHIQUE Admin',
};

export default async function AdminShippingPage() {
  const [shipments, envStatus] = await Promise.all([
    getAdminShipments(),
    getIntegrationEnvironmentStatus(),
  ]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="border-b border-[#E9DFD2] pb-6">
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#B97852] font-semibold block">
          Logistics Fulfillment Console
        </span>
        <h1 className="font-editorial text-3xl font-bold text-[#30251F]">
          Shipments & Courier Tracking
        </h1>
        <p className="text-xs text-[#30251F]/70 mt-1">
          Monitor Shiprocket courier allocation, AWB dispatch status, and tracking updates.
        </p>
      </div>

      <ShippingClient
        initialShipments={shipments}
        shiprocketConfigured={envStatus.shiprocketConfigured}
      />
    </div>
  );
}
