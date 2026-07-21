"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Button } from "@/components/ui/button";

export default function RepositoryHealthPage() {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="flex min-h-dvh overflow-x-hidden bg-surface text-zinc-100">
      <AppSidebar onOpenChange={setNavOpen} open={navOpen} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onMenuClick={() => setNavOpen(true)} />
        <main className="relative flex flex-1 items-center justify-center overflow-x-hidden px-4 py-10">
          <div className="ambient-glow pointer-events-none absolute inset-0" />
          <section className="surface-card-static relative w-full max-w-lg p-7 text-center sm:p-9">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-violet-400/20 bg-violet-500/10">
              <ShieldCheck className="size-5 text-violet-300" />
            </div>
            <h1 className="text-display mt-5 text-2xl text-white">
              Repository Health
            </h1>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Health score, strengths, and recommendations appear in the
              analysis results after you submit a project in Workspace.
            </p>
            <Button
              asChild
              className="mt-7 rounded-xl bg-violet-500 text-white hover:bg-violet-400"
            >
              <Link href="/">
                Go to Workspace
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </section>
        </main>
      </div>
    </div>
  );
}
