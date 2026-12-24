import { ChevronDown, ChevronRight, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import type { CategoryWithCounts } from '../lib/api';
import type { DepartmentId, Occasion } from '../lib/catalog';

interface CategorySidebarProps {
  departments: CategoryWithCounts[];
  totalCount: number;
  selectedCategory: DepartmentId | 'all';
  selectedSubcategory: string;
  selectedOccasion: Occasion | 'all';
  selectedMaxPrice: number | null;
  onSelectCategory: (category: DepartmentId | 'all') => void;
  onSelectSubcategory: (department: DepartmentId, sub: string) => void;
  onSelectOccasion: (occasion: Occasion | 'all') => void;
  onSelectMaxPrice: (maxPrice: number | null) => void;
  onResetFilters: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const OCCASIONS: Array<Occasion | 'all'> = [
  'all',
  'Bridal',
  'Reception',
  'Sangeet',
  'Festive',
  'Evening',
];

const PRICE_TIERS: Array<{ label: string; value: number | null }> = [
  { label: 'All Prices', value: null },
  { label: 'Under CAD 416.67', value: 416.67 },
  { label: 'Under CAD 833.33', value: 833.33 },
  { label: 'Under CAD 1666.67', value: 1666.67 },
];

function SidebarContent({
  departments,
  totalCount,
  selectedCategory,
  selectedSubcategory,
  selectedOccasion,
  selectedMaxPrice,
  onSelectCategory,
  onSelectSubcategory,
  onSelectOccasion,
  onSelectMaxPrice,
  onResetFilters,
  onAfterSelect,
}: Omit<CategorySidebarProps, 'mobileOpen' | 'onCloseMobile'> & { onAfterSelect?: () => void }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    lehengas: true,
    'salwar-suits': true,
    'palazzo-sets': true,
    anarkalis: true,
  });

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    Boolean(selectedSubcategory) ||
    selectedOccasion !== 'all' ||
    selectedMaxPrice !== null;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between pb-4 border-b border-[#2E221B]/12">
        <h3 className="font-display text-2xl font-normal text-[#2E221B]">
          Collections
        </h3>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              onResetFilters();
              onAfterSelect?.();
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#8B5A2B] hover:text-[#2E221B] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Garment Collection Hierarchy */}
      <nav aria-label="Collection categories" className="space-y-2">
        <button
          type="button"
          onClick={() => {
            onSelectCategory('all');
            onAfterSelect?.();
          }}
          className={`w-full flex items-center justify-between py-2.5 px-3 text-sm transition-colors cursor-pointer ${
            selectedCategory === 'all' && !selectedSubcategory
              ? 'bg-[#2E221B] text-[#FAF7F2] font-medium'
              : 'text-[#6A5A4E] hover:text-[#2E221B] hover:bg-[#FAF7F2]'
          }`}
        >
          <span>All Designs</span>
          <span className="tabular-nums text-xs opacity-80">{totalCount}</span>
        </button>

        {departments.map((dept) => {
          const isOpen = expanded[dept.id] ?? true;
          const isDeptActive = selectedCategory === dept.id && !selectedSubcategory;

          return (
            <div key={dept.id} className="pt-1 border-b border-[#2E221B]/8 pb-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(dept.id);
                    onAfterSelect?.();
                  }}
                  className={`flex-1 flex items-center justify-between py-2.5 px-3 text-sm transition-colors cursor-pointer ${
                    isDeptActive
                      ? 'bg-[#2E221B] text-[#FAF7F2] font-medium'
                      : selectedCategory === dept.id
                      ? 'text-[#8B5A2B] font-medium hover:bg-[#FAF7F2]'
                      : 'text-[#2E221B] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span>{dept.name}</span>
                  <span className={`tabular-nums text-xs ${isDeptActive ? 'text-[#FAF7F2]/80' : 'text-[#847366]'}`}>
                    {dept.count}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleExpand(dept.id)}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${dept.name} subcategories`}
                  className="w-9 h-9 flex items-center justify-center text-[#847366] hover:text-[#2E221B] transition-colors cursor-pointer shrink-0"
                >
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4" strokeWidth={1.6} />
                  ) : (
                    <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
                  )}
                </button>
              </div>

              {isOpen && (
                <ul className="mt-1 pl-4 space-y-0.5">
                  {dept.subcategoryCounts.map((sub) => {
                    const isSubActive =
                      selectedCategory === dept.id &&
                      selectedSubcategory.toLowerCase() === sub.name.toLowerCase();
                    return (
                      <li key={sub.name}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSubcategory(dept.id, sub.name);
                            onAfterSelect?.();
                          }}
                          className={`w-full flex items-center justify-between py-2 px-3 text-xs transition-colors cursor-pointer ${
                            isSubActive
                              ? 'text-[#8B5A2B] bg-[#FAF7F2] font-medium'
                              : 'text-[#6A5A4E] hover:text-[#2E221B] hover:bg-[#FAF7F2]/70'
                          }`}
                        >
                          <span>{sub.name}</span>
                          <span className="tabular-nums opacity-75">{sub.count}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* Occasion Filter */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs tracking-[0.16em] text-[#8B5A2B]">
          Occasion
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {OCCASIONS.map((occasion) => {
            const active = selectedOccasion === occasion;
            return (
              <button
                key={occasion}
                type="button"
                onClick={() => {
                  onSelectOccasion(occasion);
                  onAfterSelect?.();
                }}
                className={`px-3 py-2 text-xs text-center transition-colors cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-[#2E221B] text-[#FAF7F2] border-[#2E221B] font-medium'
                    : 'bg-transparent text-[#6A5A4E] border-[#2E221B]/18 hover:border-[#8B5A2B] hover:text-[#2E221B]'
                }`}
              >
                {occasion === 'all' ? 'All Events' : occasion}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Ceiling Filter */}
      <div className="space-y-2.5 pt-2">
        <h4 className="text-xs tracking-[0.16em] text-[#8B5A2B]">
          Price Guide
        </h4>
        <div className="space-y-1">
          {PRICE_TIERS.map((tier) => {
            const active = selectedMaxPrice === tier.value;
            return (
              <button
                key={tier.label}
                type="button"
                onClick={() => {
                  onSelectMaxPrice(tier.value);
                  onAfterSelect?.();
                }}
                className={`w-full text-left py-2 px-3 text-xs transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#2E221B] text-[#FAF7F2] font-medium'
                    : 'text-[#6A5A4E] hover:text-[#2E221B] hover:bg-[#FAF7F2]'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sizing Note */}
      <div className="pt-4 border-t border-[#2E221B]/10 text-[11px] text-[#6A5A4E] leading-relaxed">
        <p className="text-[#8B5A2B] font-medium mb-1">Inclusive Sizing</p>
        Available in <strong className="text-[#2E221B] font-medium">S – XXXL</strong>. Need
        larger than XXXL? Open any design to send your size and measurements.
      </div>
    </div>
  );
}

export function CategorySidebar(props: CategorySidebarProps) {
  const { mobileOpen = false, onCloseMobile } = props;

  return (
    <>
      {/* Desktop Sticky Category Sidebar */}
      <aside
        aria-label="Category filters"
        className="hidden lg:block w-72 shrink-0"
      >
        <div className="sticky top-[96px] bg-[#F2ECE3]/75 border border-[#2E221B]/10 p-6">
          <SidebarContent {...props} />
        </div>
      </aside>

      {/* Mobile & Tablet Slide-Over Category Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Category navigation">
          <div
            className="absolute inset-0 bg-[#231914]/55 animate-overlay-fade"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[300px] max-w-[85vw] h-full bg-[#FAF7F2] border-r border-[#2E221B]/14 overflow-y-auto p-6 animate-drawer-left shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-xl tracking-[0.04em] text-[#2E221B]">
                KB by Sufiya
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close category sidebar"
                className="w-10 h-10 -mr-2 flex items-center justify-center text-[#6A5A4E] hover:text-[#2E221B] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.6} />
              </button>
            </div>
            <SidebarContent {...props} onAfterSelect={onCloseMobile} />
          </div>
        </div>
      )}
    </>
  );
}
