'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { CATEGORIES } from '@/lib/data/mock-catalog';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Truck,
  RefreshCw,
  Mail,
  Instagram,
  Sparkles,
  HeartHandshake,
  Music2,
} from 'lucide-react';

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="bg-[#1C1613] text-[#FAF7F2] border-t border-[#C99A68]/20 pt-16 pb-12">
      {/* Brand Value Prop Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 border-b border-[#FAF7F2]/10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#FAF7F2]/5 border border-[#C99A68]/30 flex items-center justify-center text-[#C99A68] flex-shrink-0">
              <Truck className="w-5 h-5 stroke-[1.5]" />
            </div>
            <div>
              <h4 className="font-editorial text-sm font-semibold tracking-wide text-[#FAF7F2]">
                Complimentary Shipping Above ₹1,999
              </h4>
              <p className="text-xs text-[#FAF7F2]/60 mt-0.5">
                Carefully packaged, plastic-conscious delivery across all Indian pin codes.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center md:justify-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#FAF7F2]/5 border border-[#C99A68]/30 flex items-center justify-center text-[#C99A68] flex-shrink-0">
              <ShieldCheck className="w-5 h-5 stroke-[1.5]" />
            </div>
            <div>
              <h4 className="font-editorial text-sm font-semibold tracking-wide text-[#FAF7F2]">
                Encrypted & Trusted Payments
              </h4>
              <p className="text-xs text-[#FAF7F2]/60 mt-0.5">
                Seamless checkout with UPI (Google Pay, PhonePe, Paytm), Cards & COD.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center md:justify-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#FAF7F2]/5 border border-[#C99A68]/30 flex items-center justify-center text-[#C99A68] flex-shrink-0">
              <HeartHandshake className="w-5 h-5 stroke-[1.5]" />
            </div>
            <div>
              <h4 className="font-editorial text-sm font-semibold tracking-wide text-[#FAF7F2]">
                The AESTHIQUE Quality Promise
              </h4>
              <p className="text-xs text-[#FAF7F2]/60 mt-0.5">
                Every piece inspected by hand with 7-day transit replacement guarantee.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Col 1: Brand & Logo & Newsletter */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 bg-white rounded-full p-1 border border-[#C99A68]/40 shadow-sm flex items-center justify-center">
                <Image
                  src="/brand/aesthique-logo.png"
                  alt="AESTHIQUE"
                  fill
                  className="object-contain p-1"
                  sizes="48px"
                />
              </div>
              <div>
                <span className="font-editorial text-xl font-bold tracking-[0.2em] text-[#FAF7F2] block">
                  AESTHIQUE
                </span>
                <span className="text-[9px] uppercase tracking-[0.25em] text-[#C99A68] font-medium">
                  Little Things, Better Living.
                </span>
              </div>
            </div>

            <p className="text-xs text-[#FAF7F2]/70 leading-relaxed max-w-sm pt-2">
              AESTHIQUE curates quiet, tactile lifestyle essentials crafted to elevate everyday routines.
              From hand-thrown stoneware to pure European linens, we believe the small things define the art of living.
            </p>

            {/* Social Links */}
            <div className="pt-2 flex items-center gap-3 text-[#C99A68]">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-[#C99A68]/30 flex items-center justify-center hover:bg-[#C99A68] hover:text-[#1C1613] transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://spotify.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-[#C99A68]/30 flex items-center justify-center hover:bg-[#C99A68] hover:text-[#1C1613] transition-colors"
                aria-label="Curated Living Spotify Playlists"
              >
                <Music2 className="w-4 h-4" />
              </a>
              <a
                href="mailto:concierge@aesthique.com"
                className="w-8 h-8 rounded-full border border-[#C99A68]/30 flex items-center justify-center hover:bg-[#C99A68] hover:text-[#1C1613] transition-colors"
                aria-label="Email Us"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>

            {/* Newsletter Box */}
            <div className="pt-4">
              <span className="text-[10px] uppercase tracking-widest text-[#C99A68] font-semibold block mb-2">
                Join The AESTHIQUE Circle — 10% Off First Order
              </span>
              {subscribed ? (
                <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-800/60 p-3 rounded">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>Welcome to our inner circle. Use code WELCOME10 at checkout.</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex max-w-sm">
                  <input
                    type="email"
                    required
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="flex-1 bg-[#FAF7F2]/10 border border-[#FAF7F2]/20 px-3.5 py-2.5 text-xs text-[#FAF7F2] placeholder:text-[#FAF7F2]/40 rounded-l focus:outline-none focus:border-[#C99A68]"
                  />
                  <button
                    type="submit"
                    className="bg-[#C99A68] hover:bg-[#B97852] text-[#1C1613] px-4 py-2.5 text-xs uppercase tracking-wider font-semibold transition-colors flex items-center justify-center rounded-r"
                    aria-label="Subscribe to newsletter"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Col 2: Curated Taxonomy */}
          <div className="space-y-3">
            <h5 className="font-editorial text-sm font-semibold uppercase tracking-widest text-[#C99A68]">
              Spaces & Catalog
            </h5>
            <ul className="space-y-2 text-xs text-[#FAF7F2]/70">
              {CATEGORIES.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/category/${cat.slug}`}
                    className="hover:text-[#C99A68] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/shop" className="text-[#C99A68] hover:underline font-medium">
                  View Full Catalog →
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Customer Care & Concierge */}
          <div className="space-y-3">
            <h5 className="font-editorial text-sm font-semibold uppercase tracking-widest text-[#C99A68]">
              Customer Concierge
            </h5>
            <ul className="space-y-2 text-xs text-[#FAF7F2]/70">
              <li>
                <Link href="/account/orders" className="hover:text-[#C99A68] transition-colors">
                  Track Your Shipment
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#C99A68] transition-colors">
                  Concierge & Inquiries
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#C99A68] transition-colors">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/policies/shipping" className="hover:text-[#C99A68] transition-colors">
                  Shipping & Delivery Estimates
                </Link>
              </li>
              <li>
                <Link href="/policies/returns" className="hover:text-[#C99A68] transition-colors">
                  Artisanal Care & Returns
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Legal & Studio Details */}
          <div className="space-y-3">
            <h5 className="font-editorial text-sm font-semibold uppercase tracking-widest text-[#C99A68]">
              Studio & Policies
            </h5>
            <ul className="space-y-2 text-xs text-[#FAF7F2]/70">
              <li>
                <Link href="/about" className="hover:text-[#C99A68] transition-colors">
                  Our Philosophy & Craft
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-[#C99A68] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-[#C99A68] transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>

            <div className="pt-3 text-[11px] text-[#FAF7F2]/60 space-y-1">
              <p className="font-medium text-[#FAF7F2]/80">AESTHIQUE Design Studio</p>
              <p>Email: concierge@aesthique.com</p>
              <p>Phone: +91 98710 24500 (Mon-Sat, 10am - 7pm IST)</p>
              <p>Studio: Vasant Vihar, New Delhi - 110057, India</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar: Copyright & Payment Badges */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-[#FAF7F2]/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FAF7F2]/50">
        <p>© {new Date().getFullYear()} AESTHIQUE Lifestyle Pvt Ltd. All rights reserved.</p>
        <div className="flex items-center flex-wrap justify-center gap-3 text-[11px] uppercase tracking-wider text-[#C99A68]/80 font-medium">
          <span>UPI</span>
          <span>•</span>
          <span>RuPay</span>
          <span>•</span>
          <span>Visa</span>
          <span>•</span>
          <span>Mastercard</span>
          <span>•</span>
          <span>Net Banking</span>
          <span>•</span>
          <span>Cash on Delivery</span>
        </div>
      </div>
    </footer>
  );
};
