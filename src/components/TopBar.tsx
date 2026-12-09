import React, { useState } from 'react';
import { ArrowLeftRight, Menu } from 'lucide-react';
import { NavigationPage, StoreSettings } from '../types/inventory';
import Magnet from './reactbits/Magnet';

interface TopBarProps {
  activePage: NavigationPage;
  onOpenMobileMenu: () => void;
  onNavigate: (page: NavigationPage) => void;
  settings: StoreSettings;
}

const PAGE_TITLES: Record<NavigationPage, string> = {
  dashboard: 'Dashboard',
  products: 'Products',
  'stock-movement': 'Stock Movement',
  'low-stock-alerts': 'Low Stock Alerts',
  'movement-history': 'Movement History',
  'ai-assistant': 'AI Inventory Assistant',
  settings: 'Settings',
};

const AVATAR_URL = '/src/assets/images/store_manager_avatar_1796795685355.jpg';

export function TopBar({ activePage, onOpenMobileMenu, onNavigate, settings }: TopBarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = settings.managerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
      {/* Zone 1: Mobile toggle + Contextual Breadcrumb */}
      <div className="flex-1 flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0 text-sm overflow-hidden">
          <span className="hidden xl:inline text-slate-500 whitespace-nowrap shrink-0">
            Smart Inventory Management System
          </span>
          <span className="hidden xl:inline text-slate-300 shrink-0" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-slate-900 truncate">
            {PAGE_TITLES[activePage]}
          </h1>
        </div>
      </div>

      {/* Zone 2 & 3: Prototype notice + Primary CTA with subtle Magnet + Profile link */}
      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
        <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
          Prototype · Sample Data
        </span>

        {activePage !== 'stock-movement' && (
          <Magnet padding={34} magnetStrength={7} maxOffset={4} scale={1.015}>
            <button
              type="button"
              onClick={() => onNavigate('stock-movement')}
              className="group inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-lg shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 hover:shadow-[0_4px_12px_rgba(37,99,235,0.28)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <ArrowLeftRight className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:rotate-12" />
              <span>Record Movement</span>
            </button>
          </Magnet>
        )}

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label={`Open settings for ${settings.managerName}`}
          className="group flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md shrink-0"
        >
          {!imgError ? (
            <img
              src={AVATAR_URL}
              alt={settings.managerName}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 ring-2 ring-transparent group-hover:ring-blue-100 transition-all shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials || 'SJ'}
            </div>
          )}
          <div className="hidden sm:block text-left">
            <span className="block text-xs font-semibold text-slate-900 leading-tight whitespace-nowrap">
              {settings.managerName}
            </span>
            <span className="block text-xs text-slate-500 leading-tight whitespace-nowrap">
              {settings.managerRole}
            </span>
          </div>
        </button>
      </div>
    </header>
  );
}
