import {useState, type ReactNode} from 'react';
import {
  Calendar,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';

export type OrgNavKey = 'overview' | 'events' | 'registrations' | 'profile';

interface OrgSidebarProps {
  orgName: string;
  orgLogoUrl?: string;
  activeNav: OrgNavKey;
  onSelectNav: (nav: OrgNavKey) => void;
  onNavigate: (path: string) => void;
  onLogout?: () => void;
  children?: ReactNode;
}

export function OrgSidebar({
  orgName,
  orgLogoUrl,
  activeNav,
  onSelectNav,
  onNavigate,
  onLogout,
}: OrgSidebarProps) {
  const [mobileDrawer, setMobileDrawer] = useState(false);

  const navItems: {id: OrgNavKey; label: string; icon: typeof LayoutDashboard}[] = [
    {id: 'overview', label: 'Dashboard', icon: LayoutDashboard},
    {id: 'events', label: 'My Events', icon: Calendar},
    {id: 'registrations', label: 'Registrations', icon: Users},
    {id: 'profile', label: 'Profile & Settings', icon: Settings},
  ];

  function handleNavClick(id: OrgNavKey) {
    setMobileDrawer(false);
    onSelectNav(id);
  }

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#0B1528] text-slate-200">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-white cursor-pointer"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.3">
                <path d="M5 17L12 5l7 12H5z" strokeLinejoin="round" />
              </svg>
            </span>
            <span>EventStage</span>
          </button>

          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileDrawer(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 p-3.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}

          <div className="my-3 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileDrawer(false);
                onNavigate('/events/new');
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0 text-blue-300" />
              Create New Event
            </button>
          </div>
        </nav>
      </div>

      {/* Bottom Org Summary & Actions */}
      <div className="border-t border-white/10 p-3.5 space-y-2">
        <div className="flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
          {orgLogoUrl ? (
            <img
              src={orgLogoUrl}
              alt={orgName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover shrink-0 border border-white/15"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] font-display text-xs font-bold text-white">
              {(orgName || 'O').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{orgName}</p>
            <p className="text-[11px] text-slate-400">Organization</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileDrawer(false);
            onNavigate('/');
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors cursor-pointer"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Public Event Directory
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-red-500/15 hover:text-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent 256px Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarBody}</aside>

      {/* Mobile Header Bar Trigger */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-[#0B1528] px-4 py-3 text-white lg:hidden">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 font-display text-sm font-bold text-white cursor-pointer"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#1D4ED8] text-white">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M5 17L12 5l7 12H5z" strokeLinejoin="round" />
            </svg>
          </span>
          EventStage
        </button>

        <button
          type="button"
          aria-label="Open workspace navigation"
          onClick={() => setMobileDrawer(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
        >
          <Menu className="h-4 w-4" />
          Menu
        </button>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{sidebarBody}</div>
          <div
            className="flex-1 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileDrawer(false)}
          />
        </div>
      )}
    </>
  );
}
