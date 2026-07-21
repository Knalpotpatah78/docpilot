"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot,
  // FileText,
  // FolderOpen,
  // Layers,
  // MessageSquare,
  Plus,
  // ShieldCheck,
  Settings,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Workspace", icon: Sparkles, href: "/" },
  // Covered by Workspace analysis results tabs:
  // { label: "Features", icon: Layers, href: "/features" },
  // { label: "Repository Health", icon: ShieldCheck, href: "/repository-health" },
  // { label: "Documents", icon: FileText, href: "#" },
  // { label: "Projects", icon: FolderOpen, href: "#" },
  // { label: "Conversations", icon: MessageSquare, href: "#" },
];

type AppSidebarProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <>
      <div className="flex items-center gap-2.5 px-2 py-3.5">
        <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-[0_8px_20px_rgb(91_33_182/0.35)]">
          <Bot className="size-4 text-white" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[0.9375rem] font-semibold tracking-tight text-white">
              DocPilot
            </span>
            <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-violet-300 uppercase">
              AI
            </span>
          </div>
        </div>
      </div>

      <Button
        className="mt-4 h-10 justify-start rounded-xl bg-white text-zinc-950 shadow-sm transition-all duration-300 hover:bg-zinc-100 hover:shadow-md"
        size="lg"
      >
        <Plus data-icon="inline-start" />
        New workspace
      </Button>

      <nav className="mt-7 space-y-1" aria-label="Main navigation">
        {navigation.map(({ label, icon: Icon, href }) => {
          const active = href !== "#" && pathname === href;

          return (
            <Link
              className={cn(
                "group flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-200",
                active
                  ? "bg-violet-500/12 text-violet-200 shadow-[inset_0_0_0_1px_rgb(167_139_250/0.12)]"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
              )}
              href={href}
              key={label}
              onClick={onNavigate}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0 transition-transform duration-200",
                  active ? "text-violet-300" : "group-hover:scale-105",
                )}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 pt-6">
        <a
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition-all duration-200 hover:bg-white/[0.04] hover:text-zinc-100"
          href="#"
          onClick={onNavigate}
        >
          <Settings className="size-4 shrink-0" />
          Settings
        </a>
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] p-2.5 transition-colors duration-200 hover:bg-white/[0.05]">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal-400 to-blue-500 text-xs font-semibold text-slate-950 shadow-md shadow-teal-500/20">
            JD
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium tracking-tight text-zinc-100">Jane Doe</p>
            <p className="truncate text-[11px] text-zinc-500">Personal workspace</p>
          </div>
        </div>
      </div>
    </>
  );
}

export function AppSidebar({ open = false, onOpenChange }: AppSidebarProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onOpenChange?.(false);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    function onResize() {
      if (window.matchMedia("(min-width: 1024px)").matches) {
        onOpenChange?.(false);
      }
    }

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [onOpenChange]);

  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.06] bg-sidebar p-3.5 lg:flex">
        <SidebarContent />
      </aside>

      <div
        aria-hidden={!open}
        className={cn(
          "fixed inset-0 z-40 bg-black/65 backdrop-blur-md transition-opacity duration-300 ease-out lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => onOpenChange?.(false)}
      />

      <aside
        aria-hidden={!open}
        aria-label="Navigation drawer"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(18rem,88vw)] flex-col border-r border-white/[0.06] bg-sidebar p-3.5 shadow-[var(--shadow-card)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-1 flex justify-end">
          <Button
            aria-label="Close navigation"
            onClick={() => onOpenChange?.(false)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <X />
          </Button>
        </div>
        <SidebarContent onNavigate={() => onOpenChange?.(false)} />
      </aside>
    </>
  );
}
