import {Owner} from '../Owner';
import { useState, type FormEvent } from 'react';
import { subscribeNewsletter } from '../lib/api';
import type { DepartmentId } from '../lib/catalog';

interface FooterProps {
  onSelectCategory: (cat: DepartmentId | 'all') => void;
  onOpenBespoke: () => void;
  onOpenStoreManager: () => void;
}

export function Footer({ onSelectCategory, onOpenBespoke, onOpenStoreManager }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    try {
      const res = await subscribeNewsletter(email.trim());
      setStatus('done');
      setMessage(res.message);
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  return (
    <footer className="bg-[#EDE6DA] border-t border-[#2E221B]/12 pb-20 md:pb-12 pt-14 md:pt-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-8 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#2E221B]/12">
          <div className="md:col-span-5 space-y-4">
            <h3 className="font-display text-3xl tracking-[0.04em] text-[#2E221B]">
              KB by Sufiya
            </h3>
            <p className="text-xs sm:text-sm text-[#6A5A4E] leading-relaxed max-w-sm">
              Handcrafted Indian ethnic couture celebrating royal craftsmanship across bridal
              lehengas, salwar suits, palazzo sets, and Anarkali gowns — available in sizes
              S–XXXL and custom made-to-measure fits.
            </p>
            <p className="text-xs text-[#847366]">
              Jaipur Flagship · Johari Bazaar &nbsp;·&nbsp; Mumbai Atelier · Bandra West
            </p>
          </div>

          <div className="md:col-span-3 space-y-3 text-xs">
            <h4 className="tracking-[0.18em] text-[#8B5A2B] mb-4">Collections &amp; Tools</h4>
            <ul className="space-y-2.5 text-[#6A5A4E]">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('lehengas')}
                  className="hover:text-[#2E221B] cursor-pointer"
                >
                  Bridal Lehengas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('salwar-suits')}
                  className="hover:text-[#2E221B] cursor-pointer"
                >
                  Salwar Suits
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('palazzo-sets')}
                  className="hover:text-[#2E221B] cursor-pointer"
                >
                  Palazzo Sets
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('anarkalis')}
                  className="hover:text-[#2E221B] cursor-pointer"
                >
                  Anarkali Gowns
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenBespoke}
                  className="hover:text-[#2E221B] cursor-pointer"
                >
                  Bespoke &amp; Above-XXXL Requests
                </button>
              </li>
<Owner>              <li>
                <button
                  type="button"
                  onClick={onOpenStoreManager}
                  className="hover:text-[#2E221B] cursor-pointer"
                >
                  Manage Store (Add / Edit / Stock)
                </button>
              </li>
              <li>
                <a
                  href="/api/guide-pdf"
                  download="KB-by-Sufiya-Store-Management-Guide.pdf"
                  className="text-[#8B5A2B] hover:text-[#2E221B] font-medium"
                >
                  Download Store Guide (PDF)
                </a>
              </li>
</Owner>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs tracking-[0.18em] text-[#8B5A2B]">Private List</h4>
            <p className="text-xs text-[#6A5A4E] leading-relaxed">
              Receive seasonal bridal lookbooks and private trunk show invitations.
            </p>
            <form onSubmit={handleSubscribe} className="pt-1 flex gap-2">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                required
                className="flex-1 min-w-0 px-3.5 py-2.5 text-xs bg-[#FAF7F2] border border-[#2E221B]/18 text-[#2E221B] placeholder:text-[#847366] focus:border-[#8B5A2B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="px-4 py-2.5 text-xs font-medium text-[#FAF7F2] bg-[#2E221B] hover:bg-[#47342A] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {status === 'loading' ? '...' : 'Join'}
              </button>
            </form>
            {message && (
              <p
                className={`text-xs ${
                  status === 'error' ? 'text-red-700' : 'text-[#8B5A2B]'
                }`}
              >
                {message}
              </p>
            )}
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#847366]">
          <p>© {new Date().getFullYear()} KB by Sufiya. All rights reserved.</p>
          <p>Complimentary insured shipping on orders over CAD 250.00</p>
        </div>
      </div>
    </footer>
  );
}
