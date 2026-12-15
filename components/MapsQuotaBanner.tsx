'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

export function notifyMapsQuotaExceeded() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export default function MapsQuotaBanner() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const win = window as unknown as {
      gm_authFailure?: () => void;
    };

    const prevAuthFailure = win.gm_authFailure;
    win.gm_authFailure = () => {
      if (typeof prevAuthFailure === 'function') prevAuthFailure();
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    };

    const origError = console.error;
    console.error = (...args: unknown[]) => {
      origError.apply(console, args);
      const joined = args.map(String).join(' ');
      if (
        /OverQuotaMapError|QuotaExceededError|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT/i.test(joined)
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    };

    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);

    return () => {
      console.error = origError;
      win.gm_authFailure = prevAuthFailure;
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  if (!quotaExceeded) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-50 w-full bg-amber-50 border-b border-amber-300 px-4 py-2.5 text-xs sm:text-sm text-amber-950"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Google Maps demo key daily quota reached. Manual street/barangay entry and browser GPS
            coordinates remain available for rescue reporting.
          </span>
        </div>
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noreferrer"
          className="font-semibold underline text-amber-900 hover:text-amber-950 whitespace-nowrap"
        >
          Quota &amp; Billing Guide
        </a>
      </div>
    </div>
  );
}
