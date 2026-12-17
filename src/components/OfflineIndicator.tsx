/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2 rounded-xl bg-[#0F2147] px-3.5 py-2.5 text-xs font-medium text-white shadow-lg border border-[#2A4270]"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#C5D4EC]" />
      <span>Offline Mode — Showing cached logs until connection returns.</span>
    </div>
  );
};
