import { ArrowUpRight } from 'lucide-react';
import type { CategoryWithCounts } from '../lib/api';
import type { DepartmentId } from '../lib/catalog';

interface FeaturedDepartmentsProps {
  departments: CategoryWithCounts[];
  onSelectDepartment: (id: DepartmentId) => void;
}

const MOBILE_SUBTITLES: Record<DepartmentId, string> = {
  lehengas: 'Bridal & Reception',
  'salwar-suits': 'Silk & Banarasi',
  'palazzo-sets': 'Festive & Sharara',
  anarkalis: 'Kalidar Gowns',
};

export function FeaturedDepartments({
  departments,
  onSelectDepartment,
}: FeaturedDepartmentsProps) {
  return (
    <section
      id="departments"
      aria-labelledby="departments-heading"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-14 md:py-24"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 md:pb-12 border-b border-[#2E221B]/12">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#8B5A2B] mb-2">
            Signature Silhouettes
          </p>
          <h2
            id="departments-heading"
            className="font-display text-3xl md:text-[2.65rem] leading-tight font-normal text-[#2E221B] text-balance"
          >
            Curated Couture Collections
          </h2>
        </div>
        <p className="text-sm text-[#6A5A4E] max-w-md leading-relaxed">
          Hand-finished bridal lehengas, salwar suits, palazzo sets, and Anarkali gowns tailored
          in sizes S to XXXL — plus made-to-measure bespoke fits above XXXL.
        </p>
      </div>

      {/* Borderless 4-Column Desktop / 2x2 Mobile Editorial Cards */}
      <div className="mt-8 md:mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 md:gap-7">
        {departments.map((dept) => (
          <button
            key={dept.id}
            type="button"
            onClick={() => onSelectDepartment(dept.id)}
            className="group text-left flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5A2B]"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#EFE7DC]">
              {dept.heroImage ? <img
                src={dept.heroImage}
                alt={`${dept.name} — ${dept.tagline}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
              /> : <span className="absolute inset-0 grid place-items-center font-display text-2xl text-[#896748]">KB by Sufiya</span>}
            </div>
            <div className="pt-3.5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-medium text-[#2E221B] group-hover:text-[#8B5A2B] transition-colors leading-tight">
                  {dept.name}
                </h3>
                <p className="mt-1 text-[11px] sm:text-xs text-[#6A5A4E] leading-snug">
                  <span className="sm:hidden">{MOBILE_SUBTITLES[dept.id]}</span>
                  <span className="hidden sm:inline">{dept.tagline}</span>
                </p>
              </div>
              <ArrowUpRight
                className="w-4 h-4 mt-1 shrink-0 text-[#8B5A2B] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={1.6}
              /> : <span className="absolute inset-0 grid place-items-center font-display text-2xl text-[#896748]">KB by Sufiya</span>}
            </div>
            <p className="mt-1 text-[11px] text-[#847366] tabular-nums">
              {dept.count} piece{dept.count === 1 ? '' : 's'} · S–XXXL &amp; Custom
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
