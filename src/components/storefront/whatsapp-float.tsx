'use client';

import React from 'react';
import { MessageCircle } from 'lucide-react';

/**
 * Sleek circular floating WhatsApp Gift Concierge action icon in bottom-right,
 * cleanly separated from carousel controls and mobile bottom bar.
 */
export const WhatsAppFloat: React.FC = () => {
  const whatsappUrl =
    'https://wa.me/917852030852?text=Hello%20AESTHIQUE%20Support%2C%20I%20would%20like%20help%20with%20my%20order.';

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with AESTHIQUE Gift Concierge on WhatsApp"
      title="Chat with Gift Concierge"
      className="fixed bottom-[76px] lg:bottom-6 right-4 lg:right-6 z-30 w-12 h-12 rounded-full bg-[#1C7C47] hover:bg-[#145E35] text-white border-2 border-[#FAF7F2] shadow-elevated flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95"
    >
      <MessageCircle className="w-6 h-6 stroke-[2]" />
    </a>
  );
};
