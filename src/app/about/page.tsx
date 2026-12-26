import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Sparkles, Compass, Feather, Clock, ArrowRight, ShieldCheck, HeartHandshake } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* Editorial Header */}
      <section className="relative min-h-[55vh] flex items-center justify-center bg-aesthique-espresso overflow-hidden">
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1800&q=80"
            alt="AESTHIQUE Studio Philosophy"
            fill
            priority
            className="object-cover object-center filter brightness-[0.65]"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-aesthique-espresso via-aesthique-espresso/50 to-transparent" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.3em] text-aesthique-gold font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Studio Manifesto</span>
          </span>
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-bold text-aesthique-ivory tracking-tight">
            The cutest things, just a click away.
          </h1>
          <p className="text-xs sm:text-sm text-aesthique-ivory/80 max-w-2xl mx-auto leading-relaxed">
            AESTHIQUE was founded on a quiet conviction: the objects that inhabit our intimate daily spaces shape our tranquility, our presence, and our sense of home.
          </p>
        </div>
      </section>

      {/* Brand Story Body */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 sm:space-y-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div className="space-y-5 text-xs sm:text-sm text-aesthique-espresso/80 leading-relaxed">
            <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold">
              Slow Merchandising
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-bold text-aesthique-espresso">
              Elevating the Ordinary.
            </h2>
            <p>
              In a culture dominated by disposable novelties and hurried mass production, AESTHIQUE stands for intentional slowness. We believe that an essential tool — be it a coffee dripper, a hand-thrown stoneware bowl, or a raw linen throw — should bring quiet joy each time it is held.
            </p>
            <p>
              We collaborate closely with master Indian ceramicists, heirloom woodcarvers, and ethical textile weavers to create objects that bridge traditional tactile heritage with minimalist modern living.
            </p>
            <div className="pt-2">
              <div className="inline-flex items-center gap-3 py-2 px-4 rounded-full bg-aesthique-ivory border border-aesthique-beige text-xs text-aesthique-espresso font-medium">
                <HeartHandshake className="w-4 h-4 text-aesthique-copper" />
                <span>Fair artisan compensation & zero synthetic glazes</span>
              </div>
            </div>
          </div>

          <div className="relative aspect-[4/5] bg-aesthique-ivory border border-aesthique-beige/80 rounded-2xl overflow-hidden shadow-soft">
            <Image
              src="https://images.unsplash.com/photo-1616046229478-9901c5536a45?auto=format&fit=crop&w=1000&q=80"
              alt="Artisanal Ceramics in Studio"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </div>
        </div>

        {/* 3 Pillars */}
        <div className="pt-8 border-t border-aesthique-beige/80 space-y-10">
          <div className="text-center max-w-md mx-auto space-y-2">
            <span className="text-[10px] uppercase tracking-[0.25em] text-aesthique-copper font-semibold">
              Our Principles
            </span>
            <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-aesthique-espresso">
              The Three Tenets
            </h3>
            <p className="text-xs text-aesthique-espresso/70">
              Guiding every collection we release to our discerning patrons.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-aesthique-beige/80 rounded-2xl p-7 space-y-4 text-center shadow-card hover:shadow-luxury hover:border-aesthique-gold/40 transition-all duration-300">
              <div className="w-12 h-12 mx-auto rounded-full bg-aesthique-ivory flex items-center justify-center text-aesthique-copper">
                <Compass className="w-5 h-5" />
              </div>
              <h4 className="font-editorial text-base font-semibold text-aesthique-espresso">
                Tactile Integrity
              </h4>
              <p className="text-xs text-aesthique-espresso/70 leading-relaxed">
                Raw stoneware, solid brass, unbleached organic linen, and vegetable-tanned leather that age gracefully with daily touch and patina.
              </p>
            </div>

            <div className="bg-white border border-aesthique-beige/80 rounded-2xl p-7 space-y-4 text-center shadow-card hover:shadow-luxury hover:border-aesthique-gold/40 transition-all duration-300">
              <div className="w-12 h-12 mx-auto rounded-full bg-aesthique-ivory flex items-center justify-center text-aesthique-copper">
                <Feather className="w-5 h-5" />
              </div>
              <h4 className="font-editorial text-base font-semibold text-aesthique-espresso">
                Quiet Aesthetics
              </h4>
              <p className="text-xs text-aesthique-espresso/70 leading-relaxed">
                No loud logos or ostentatious branding. Only harmonious earth tones, warm metallics, and balanced architectural proportions.
              </p>
            </div>

            <div className="bg-white border border-aesthique-beige/80 rounded-2xl p-7 space-y-4 text-center shadow-card hover:shadow-luxury hover:border-aesthique-gold/40 transition-all duration-300">
              <div className="w-12 h-12 mx-auto rounded-full bg-aesthique-ivory flex items-center justify-center text-aesthique-copper">
                <Clock className="w-5 h-5" />
              </div>
              <h4 className="font-editorial text-base font-semibold text-aesthique-espresso">
                Heirloom Utility
              </h4>
              <p className="text-xs text-aesthique-espresso/70 leading-relaxed">
                Objects that maintain relevance beyond fleeting decor trends, designed to withstand decades of mindful daily use.
              </p>
            </div>
          </div>
        </div>

        {/* Studio Quote Banner */}
        <div className="bg-aesthique-ivory/60 border border-aesthique-beige/80 rounded-2xl p-8 sm:p-14 text-center max-w-3xl mx-auto space-y-4">
          <p className="font-editorial text-xl sm:text-2xl text-aesthique-espresso italic leading-relaxed">
            &ldquo;We don&apos;t just decorate spaces. We enrich the private, quiet hours you spend within them.&rdquo;
          </p>
          <div className="text-xs uppercase tracking-widest text-aesthique-copper font-semibold pt-2">
            AESTHIQUE Design Studio &bull; New Delhi
          </div>
        </div>

        {/* CTA */}
        <div className="text-center pt-4">
          <Link href="/shop">
            <Button variant="primary" size="lg" className="rounded-full px-8 inline-flex items-center gap-2">
              <span>Explore The Catalog</span>
              <ArrowRight className="w-4 h-4 text-aesthique-gold" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
