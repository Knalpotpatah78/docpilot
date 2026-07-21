import { Bell, Command, PanelLeft, Search } from "lucide-react";

import { Button } from "@/components/ui/button";

type AppHeaderProps = {
  onMenuClick?: () => void;
};

export function AppHeader({ onMenuClick }: AppHeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] bg-surface/75 px-3 backdrop-blur-xl sm:h-16 sm:px-5 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
        <Button
          aria-label="Open navigation"
          className="shrink-0 transition-colors duration-200 lg:hidden"
          onClick={onMenuClick}
          size="icon"
          type="button"
          variant="ghost"
        >
          <PanelLeft />
        </Button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-zinc-100">
            Research workspace
          </p>
          <p className="hidden truncate text-xs leading-relaxed text-zinc-500 sm:block">
            Ask, create, and organize your work
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          className="hidden h-9 w-52 items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 text-left text-sm text-zinc-500 shadow-sm transition-all duration-200 hover:border-white/12 hover:bg-white/[0.06] hover:text-zinc-400 md:flex lg:w-64"
          type="button"
        >
          <Search className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">Search workspace</span>
          <kbd className="flex shrink-0 items-center gap-0.5 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
            <Command className="size-2.5" />K
          </kbd>
        </button>
        <Button
          aria-label="Search"
          className="transition-colors duration-200 md:hidden"
          size="icon"
          type="button"
          variant="ghost"
        >
          <Search />
        </Button>
        <Button
          aria-label="Notifications"
          className="transition-colors duration-200"
          size="icon"
          type="button"
          variant="ghost"
        >
          <Bell />
        </Button>
      </div>
    </header>
  );
}
