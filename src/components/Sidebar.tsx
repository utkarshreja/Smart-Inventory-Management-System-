import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRightLeft,
  BarChart3,
  Bot,
  Building2,
  ChevronsUpDown,
  History,
  LayoutDashboard,
  Package,
  Settings,
  Store,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NavigationPage } from '../types/inventory';

interface SidebarProps {
  activePage: NavigationPage;
  onNavigate: (page: NavigationPage) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  lowStockCount: number;
  storeName: string;
  managerName?: string;
  managerRole?: string;
}

interface NavItem {
  id: NavigationPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const AVATAR_URL = '/src/assets/images/store_manager_avatar_1796795685355.jpg';

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  lowStockCount,
  storeName,
  managerName = 'Sarah Jenkins',
  managerRole = 'Operations Manager',
}: SidebarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = managerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const navGroups: NavGroup[] = [
    {
      title: 'OVERVIEW',
      items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'INVENTORY',
      items: [
        { id: 'warehouses', label: 'Warehouses', icon: Building2 },
        { id: 'products', label: 'Products', icon: Package },
      ],
    },
    {
      title: 'OPERATIONS',
      items: [
        { id: 'stock-movement', label: 'Stock Movement', icon: ArrowLeftRight },
        { id: 'stock-transfer', label: 'Stock Transfer', icon: ArrowRightLeft },
        {
          id: 'low-stock-alerts',
          label: 'Low Stock Alerts',
          icon: AlertTriangle,
          badgeCount: lowStockCount,
        },
        { id: 'movement-history', label: 'Movement History', icon: History },
      ],
    },
    {
      title: 'ANALYTICS',
      items: [{ id: 'reports', label: 'Reports', icon: BarChart3 }],
    },
    {
      title: 'INTELLIGENCE',
      items: [{ id: 'ai-assistant', label: 'AI Inventory Assistant', icon: Bot }],
    },
    {
      title: 'SYSTEM',
      items: [{ id: 'settings', label: 'Settings', icon: Settings }],
    },
  ];

  const handleSelect = (page: NavigationPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const renderNavList = (isCollapsed: boolean, animated: boolean) => (
    <nav
      aria-label="Main navigation"
      className="flex-1 min-h-0 px-3 py-3 space-y-4 overflow-y-auto"
    >
      {navGroups.map((group, groupIdx) => (
        <div
          key={group.title}
          className={
            isCollapsed && groupIdx > 0
              ? 'pt-2 border-t border-[#DCE5F2] dark:border-slate-800/80'
              : ''
          }
        >
          {!isCollapsed && (
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase text-slate-400 dark:text-slate-500 select-none">
              {group.title}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative w-full flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-[10px] text-[13.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'font-semibold text-[#1D4ED8] dark:text-blue-300'
                      : 'font-medium text-slate-600 dark:text-slate-300 hover:bg-[#E4EEFB] dark:hover:bg-slate-800/75 hover:text-slate-900 dark:hover:text-white'
                  } ${isCollapsed ? 'justify-center px-2' : ''}`}
                >
                  {isActive &&
                    (animated ? (
                      <motion.span
                        layoutId="desktop-sidebar-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-[10px] bg-[#DCE8FB] dark:bg-blue-500/15 border border-[#C6DAFA] dark:border-blue-500/30 shadow-[0_1px_2px_rgba(37,99,235,0.06)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="absolute inset-0 rounded-[10px] bg-[#DCE8FB] dark:bg-blue-500/15 border border-[#C6DAFA] dark:border-blue-500/30 shadow-[0_1px_2px_rgba(37,99,235,0.06)]"
                        aria-hidden="true"
                      />
                    ))}

                  <Icon
                    className={`relative z-10 w-[18px] h-[18px] shrink-0 transition-transform duration-150 ${
                      isActive
                        ? 'text-[#2563EB] dark:text-blue-400'
                        : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-100 group-hover:scale-105'
                    }`}
                  />

                  {!isCollapsed && (
                    <span className="relative z-10 flex-1 text-left truncate whitespace-nowrap">
                      {item.label}
                    </span>
                  )}

                  {!isCollapsed && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                    <span
                      className={`relative z-10 text-xs font-mono font-semibold tabular-nums shrink-0 ${
                        isActive
                          ? 'text-[#1D4ED8] dark:text-blue-300'
                          : 'text-slate-500 dark:text-amber-400'
                      }`}
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const renderProfileFooter = (isCollapsed: boolean) => (
    <div className="p-3 border-t border-[#DFE7F3] dark:border-slate-800/90 shrink-0">
      <button
        type="button"
        onClick={() => handleSelect('settings')}
        title={isCollapsed ? `${managerName} · ${managerRole}` : 'Open account settings'}
        aria-label={`Account profile: ${managerName}, ${managerRole}`}
        className={`w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#E4EEFB] dark:hover:bg-slate-800/75 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          isCollapsed ? 'justify-center' : ''
        }`}
      >
        {!imgError ? (
          <img
            src={AVATAR_URL}
            alt={managerName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-8 h-8 rounded-full object-cover border border-white dark:border-slate-700 shadow-xs shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials || 'SJ'}
          </div>
        )}

        {!isCollapsed && (
          <>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate leading-tight">
                {managerName}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                {managerRole}
              </span>
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
          </>
        )}
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar (Stationary 100vh, Light Pale Blue Surface) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 h-full min-h-0 bg-[#EEF4FC] dark:bg-[#0D1526] text-slate-800 dark:text-slate-100 border-r border-[#DFE7F3] dark:border-slate-800/90 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 flex items-center border-b border-[#DFE7F3] dark:border-slate-800/90 px-4 shrink-0 ${
            collapsed ? 'justify-center' : 'justify-start'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 shadow-[0_2px_10px_rgba(37,99,235,0.28)] flex items-center justify-center shrink-0">
              <Store className="w-4.5 h-4.5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0" title={storeName}>
                <span className="block font-display text-[15px] font-bold text-slate-900 dark:text-white truncate tracking-tight leading-tight">
                  INVENTO
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                  Smart Inventory SaaS
                </span>
              </div>
            )}
          </div>
        </div>

        {renderNavList(collapsed, true)}

        {renderProfileFooter(collapsed)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
              aria-hidden="true"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-72 max-w-[85vw] bg-[#EEF4FC] dark:bg-[#0D1526] text-slate-800 dark:text-slate-100 flex flex-col h-full border-r border-[#DFE7F3] dark:border-slate-800 shadow-2xl"
            >
              <div className="h-16 flex items-center justify-between px-4 border-b border-[#DFE7F3] dark:border-slate-800/90 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 shadow-[0_2px_10px_rgba(37,99,235,0.28)] flex items-center justify-center shrink-0">
                    <Store className="w-4.5 h-4.5 text-white" />
                  </div>
                  <div className="min-w-0" title={storeName}>
                    <span className="block font-display text-[15px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                      INVENTO
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                      Smart Inventory SaaS
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-[#E4EEFB] dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavList(false, false)}
              {renderProfileFooter(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
