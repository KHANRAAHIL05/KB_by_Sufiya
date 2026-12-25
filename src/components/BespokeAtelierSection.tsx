import { ArrowRight } from 'lucide-react';

interface BespokeAtelierSectionProps {
  inquiryCount: number;
  onOpenBespoke: () => void;
}

const STEPS = [
  {
    number: '01.',
    title: 'Design & Size Consultation',
    description:
      'Choose your silhouette—bridal lehenga, salwar suit, palazzo set, or Anarkali gown—in any standard size S–XXXL or custom extended sizing above XXXL.',
  },
  {
    number: '02.',
    title: 'Hand Embroidery & Draping',
    description:
      'Master karigars execute zardozi, dabka, and gota patti motifs by hand with swatch approvals before final garment construction.',
  },
  {
    number: '03.',
    title: 'Made-to-Measure Fitting',
    description:
      'Every ensemble is tailored to your exact bust, waist, hip, shoulder, and length measurements with generous heirloom seam allowances.',
  },
];

export function MakingTime(){
  return <p className="mt-5 border-l-2 border-[#98683c] bg-[#f4e9db] px-4 py-3 text-sm leading-relaxed text-[#513825]">Please allow <strong>40–45 days</strong> to make your bespoke garment. Shipping time is additional.</p>;
}

export function BespokeAtelierSection({
  inquiryCount,
  onOpenBespoke,
}: BespokeAtelierSectionProps) {
  return (
    <section
      id="bespoke"
      aria-labelledby="bespoke-heading"
      className="relative bg-[#F2ECE3] border-y border-[#2E221B]/10 py-16 md:py-24"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs tracking-[0.2em] text-[#8B5A2B] mb-3">
              Bespoke Atelier · All Sizes Welcome
            </p>
            <h2
              id="bespoke-heading"
              className="font-display text-3xl md:text-[2.75rem] leading-[1.12] font-normal text-[#2E221B] text-balance"
            >
              Custom Dress Design, Crafted Around You
            </h2>
            <p className="mt-5 text-sm md:text-[15px] leading-relaxed text-[#6A5A4E] max-w-md">
              Commission a one-of-a-kind bridal lehenga, custom salwar suit, or extended-size
              couture ensemble beyond XXXL directly with Sufiya&apos;s atelier team.
            </p>
            <MakingTime/>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={onOpenBespoke}
                className="inline-flex items-center gap-3 px-7 py-3.5 text-sm font-medium tracking-[0.05em] text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Start Custom Request</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
              {inquiryCount > 0 && (
                <button
                  type="button"
                  onClick={()=>location.assign('/bespoke#saved')}
                  className="royal-link text-xs text-[#8B5A2B] font-medium tabular-nums cursor-pointer"
                >
                  View {inquiryCount} saved request{inquiryCount > 1 ? 's' : ''}
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6 lg:gap-8">
            {STEPS.map((step) => (
              <div
                key={step.number}
                className="pt-6 border-t border-[#8B5A2B]/35 flex flex-col gap-3"
              >
                <span className="font-display text-2xl text-[#8B5A2B] tabular-nums">
                  {step.number}
                </span>
                <h3 className="font-display text-xl font-medium text-[#2E221B] leading-snug">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#6A5A4E]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
