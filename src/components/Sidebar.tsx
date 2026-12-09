import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bot,
  ChevronLeft,
  ChevronRight,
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
}

interface NavItem {
  id: NavigationPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  lowStockCount,
  storeName,
}: SidebarProps) {
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'stock-movement', label: 'Stock Movement', icon: ArrowLeftRight },
    {
      id: 'low-stock-alerts',
      label: 'Low Stock Alerts',
      icon: AlertTriangle,
      badgeCount: lowStockCount,
    },
    { id: 'movement-history', label: 'Movement History', icon: History },
    { id: 'ai-assistant', label: 'AI Inventory Assistant', icon: Bot },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelect = (page: NavigationPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const renderNavList = (isCollapsed: boolean, animated: boolean) => (
    <nav aria-label="Main navigation" className="flex-1 min-h-0 px-3 py-4 space-y-1 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activePage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            title={isCollapsed ? item.label : undefined}
            aria-current={isActive ? 'page' : undefined}
            className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              isActive
                ? 'text-white'
                : 'text-slate-300/90 hover:bg-slate-800/70 hover:text-white'
            } ${isCollapsed ? 'justify-center px-2' : ''}`}
          >
            {isActive &&
              (animated ? (
                <motion.span
                  layoutId="desktop-sidebar-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-blue-600 shadow-[0_1px_8px_rgba(37,99,235,0.45)]"
                  aria-hidden="true"
                />
              ) : (
                <span
                  className="absolute inset-0 rounded-lg bg-blue-600 shadow-[0_1px_8px_rgba(37,99,235,0.45)]"
                  aria-hidden="true"
                />
              ))}
            <Icon
              className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-150 ${
                isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200 group-hover:scale-105'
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
                  isActive ? 'text-blue-100' : 'text-amber-400'
                }`}
              >
                {item.badgeCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 h-full min-h-0 bg-[#0B1220] text-slate-100 border-r border-slate-800/80 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-slate-800/80 px-4 ${
            collapsed ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 shadow-[0_2px_10px_rgba(37,99,235,0.4)] flex items-center justify-center shrink-0">
              <Store className="w-4 h-4 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-display text-sm font-semibold text-white truncate tracking-tight">
                  Smart Inventory
                </span>
                <span className="block text-xs text-slate-400 truncate">{storeName}</span>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center py-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNavList(collapsed, true)}

        <div className="p-3 border-t border-slate-800/80">
          {!collapsed ? (
            <div className="px-2 py-1.5">
              <p className="text-xs font-medium text-slate-300 truncate">Prototype Phase 1</p>
              <p className="text-xs text-slate-400 truncate">Sample data · Client session</p>
            </div>
          ) : (
            <div className="text-center text-xs font-mono text-slate-400" title="Prototype Phase 1">
              P1
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
              aria-hidden="true"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-72 max-w-[85vw] bg-[#0B1220] text-slate-100 flex flex-col h-full border-r border-slate-800 shadow-2xl"
            >
              <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 shadow-[0_2px_10px_rgba(37,99,235,0.4)] flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-display text-sm font-semibold text-white truncate">
                      Smart Inventory
                    </span>
                    <span className="block text-xs text-slate-400 truncate">{storeName}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavList(false, false)}
              <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400">
                Prototype Phase 1 · Sample data
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
