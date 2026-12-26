import React from 'react';
import { getAdminSettings, getIntegrationEnvironmentStatus } from '../actions';
import { SettingsClient } from './settings-client';

export const metadata = {
  title: 'Store Settings & Integrations | AESTHIQUE Admin',
};

export default async function AdminSettingsPage() {
  const [settings, envStatus] = await Promise.all([
    getAdminSettings(),
    getIntegrationEnvironmentStatus(),
  ]);

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="border-b border-aesthique-beige pb-6">
        <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold block">
          Platform Configuration
        </span>
        <h1 className="font-editorial text-3xl font-bold text-aesthique-espresso">
          Store Settings &amp; Integrations
        </h1>
        <p className="text-xs text-aesthique-espresso/70 mt-1">
          Configure store tagline, customer care number, free-delivery thresholds, and verify connected services.
        </p>
      </div>

      <SettingsClient initialSettings={settings} envStatus={envStatus} />
    </div>
  );
}
