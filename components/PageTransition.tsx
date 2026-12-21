'use client';

import React, { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Lightweight CSS-only editorial fade transition (avoids shipping framer-motion globally
 * and guarantees identical SSR/client DOM structure without hydration mismatches).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="dolj-page-fade">
      {children}
    </div>
  );
}
