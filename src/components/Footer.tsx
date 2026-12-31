import type { SiteContentConfig } from '../shared/types';

interface FooterProps {
  siteContent: SiteContentConfig;
  celebrationYear: number;
}

export function Footer({ siteContent, celebrationYear }: FooterProps) {
  return (
    <footer className="relative z-10 mt-10 border-t border-[#d4af37]/18 bg-[#040714]/45 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl flex-col items-center px-6 py-14 text-center sm:px-8">
        <div
          className="mb-6 h-px w-24 bg-gradient-to-r from-transparent via-[#d4af37]/60 to-transparent"
          aria-hidden="true"
        />
        <p className="font-display text-silver-soft text-lg font-medium tracking-wide sm:text-xl">
          {siteContent.footerTitle}
        </p>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300/85 sm:text-[15px]">
          {siteContent.footerMessage}
        </p>
        <p className="mt-8 text-xs text-slate-500">
          Gema Tahun Baru {celebrationYear} <span aria-hidden="true">·</span> Perayaan bersama di bawah langit kosmik
        </p>
      </div>
    </footer>
  );
}
