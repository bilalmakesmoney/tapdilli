import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, ChevronDown, Play } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toYouTubeEmbedUrl } from '../utils/commerce';

export function HowToApplyPage() {
  const { tutorialVideos, faqs } = useStore();
  const [openFaqId, setOpenFaqId] = useState<number | null>(null);

  const applicationFaqs = faqs.filter((f) => f.category === 'application');
  const displayFaqs = applicationFaqs.length > 0 ? applicationFaqs : faqs.slice(0, 4);

  const steps = [
    {
      num: '01',
      title: 'Clean & Degrease Your Card',
      body: 'Wipe both faces of your metro card with a dry microfibre cloth or alcohol prep pad so dust and skin oils do not weaken edge adhesion.',
    },
    {
      num: '02',
      title: 'Peel Half the Backing Liner',
      body: 'Fold back roughly 2 cm of the grid liner along the top edge. Avoid touching the exposed acrylic adhesive with your fingertips.',
    },
    {
      num: '03',
      title: 'Align Top Corners & Chip Window',
      body: 'Line up the curved corners (and the EMV chip cutout if using Half Chip) before pressing down. You can gently lift and realign if crooked.',
    },
    {
      num: '04',
      title: 'Smooth Outward & Seal Edges',
      body: 'Slide your thumb firmly from the center toward the outer edges as you peel away the remaining liner. Press all four corners for 10 seconds.',
    },
  ];

  const mistakes = [
    {
      title: 'Applying over dust or pocket lint',
      fix: 'Even a single speck leaves a visible bump. Always wipe the card dry first.',
    },
    {
      title: 'Stretching the vinyl while pulling',
      fix: 'Vinyl stretches under tension and shrinks back later. Let it lay naturally onto the card.',
    },
    {
      title: 'Choosing Full Cover for a chipped NCMC card',
      fix: 'If your card has a gold EMV chip that you insert at ATMs or kiosks, choose Half Chip.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-16 space-y-12 sm:space-y-16 text-[#670626]">
      {/* Editorial Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center border-b border-[#670626]/15 pb-10 sm:pb-14">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Installation Guide
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight headline-balance">
            Applying Your Skin Is Easy.
          </h1>
          <p className="text-sm sm:text-base text-[#4E0A20] leading-relaxed">
            Every TAPDILLI skin features micro air-release adhesive channels—meaning bubbles push right out and corners stay crisp through months of daily metro taps.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors w-full sm:w-auto"
          >
            <span>Pick Your Skin</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="lg:col-span-7 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-2 sm:p-2.5">
          <div className="aspect-video rounded-xl bg-[#FFDDE2]/45 overflow-hidden">
            <img
              src="/src/assets/images/howto_blush_wrap_1797073954491.jpg"
              alt="Hands aligning a TAPDILLI matte burgundy metro card skin over a blush desk surface"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Tutorial Videos (Managed via Admin Dashboard) */}
      <section className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Video Walkthroughs
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
            Watch Before You Wrap
          </h2>
        </div>

        {tutorialVideos.length === 1 && !toYouTubeEmbedUrl(tutorialVideos[0].videoUrl) ? (
          <article className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 bg-[#1D060D] flex items-center justify-center p-4 sm:p-6">
              <video
                src={tutorialVideos[0].videoUrl}
                controls
                playsInline
                preload="metadata"
                className="w-full max-w-[260px] sm:max-w-[300px] aspect-[9/16] max-h-[440px] sm:max-h-[520px] object-contain rounded-xl bg-black"
              />
            </div>
            <div className="lg:col-span-7 p-5 sm:p-10 space-y-4">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-[#7A1F3C] bg-[#FFDDE2]/60 px-3 py-1 rounded-full">
                <Play className="w-3 h-3" aria-hidden="true" />
                <span>{tutorialVideos[0].durationLabel} Walkthrough</span>
              </div>
              <h3 className="font-display text-xl sm:text-3xl font-semibold text-[#670626]">
                {tutorialVideos[0].title}
              </h3>
              <p className="text-sm sm:text-base text-[#4E0A20] leading-relaxed max-w-xl">
                {tutorialVideos[0].description}
              </p>
            </div>
          </article>
        ) : (
          <div
            className={`grid grid-cols-1 gap-6 ${
              tutorialVideos.length > 1 ? 'md:grid-cols-2' : 'max-w-2xl'
            }`}
          >
            {tutorialVideos.map((vid) => {
              const embedUrl = toYouTubeEmbedUrl(vid.videoUrl);
              return (
                <article
                  key={vid.id}
                  className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-video bg-[#1D060D] relative">
                    {embedUrl ? (
                      <iframe
                        src={embedUrl}
                        title={vid.title}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <video
                        src={vid.videoUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain bg-black"
                      />
                    )}
                  </div>
                  <div className="p-5 flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#670626]">
                        {vid.title}
                      </h3>
                      <p className="text-sm text-[#4E0A20] mt-1">{vid.description}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs text-[#7A1F3C] shrink-0">
                      <Play className="w-3 h-3" aria-hidden="true" />
                      {vid.durationLabel}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4-Step Breakdown */}
      <section className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-10 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Step by Step
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
            60-Second Application Method
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step) => (
            <div key={step.num} className="border-t-2 border-[#670626] pt-4 space-y-2">
              <span className="font-mono-tabular text-xs font-bold text-[#7A1F3C]">
                STEP {step.num}
              </span>
              <h3 className="font-display text-base font-semibold">{step.title}</h3>
              <p className="text-sm text-[#4E0A20] leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Common Mistakes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Pro Tips
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Common Mistakes to Avoid
          </h2>
          <p className="text-sm text-[#4E0A20] leading-relaxed">
            Take 10 seconds to prep the surface and line up the corners—your skin will sit flush with the card edge.
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {mistakes.map((m) => (
            <div
              key={m.title}
              className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 flex items-start gap-3.5"
            >
              <AlertCircle className="w-5 h-5 text-[#670626] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-display text-sm font-semibold text-[#670626]">
                  {m.title}
                </h3>
                <p className="text-sm text-[#4E0A20] mt-1">{m.fix}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Application FAQs */}
      <section className="max-w-3xl mx-auto pt-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight mb-6 text-center">
          Application FAQs
        </h2>
        <div className="divide-y divide-[#670626]/15 border border-[#670626]/15 rounded-2xl bg-[#FFF5F7] px-6">
          {displayFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="w-full py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-display text-base font-semibold text-[#670626]">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#7A1F3C] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="pb-4 text-sm text-[#4E0A20] leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
