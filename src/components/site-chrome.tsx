import Link from "next/link";

import { Logo } from "./logo";

export function SiteHeader({ active }: { active?: "library" | "pricing" | "docs" }) {
  const linkClass = (key: string) =>
    `text-sm font-medium transition-colors ${active === key ? "text-ink" : "text-muted hover:text-ink"}`;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          <Link href="/library" className={linkClass("library")}>
            Library
          </Link>
          <Link href="/#how-it-works" className="text-sm font-medium text-muted transition-colors hover:text-ink">
            How it works
          </Link>
          <Link href="/pricing" className={linkClass("pricing")}>
            Pricing
          </Link>
          <Link href="/docs" className={linkClass("docs")}>
            Docs
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-ink sm:inline-flex">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-primary btn-sm">
            Start free
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            The routing layer for AI agents: one call finds the right reviewed skill, explains the decision and collects
            the outcome that improves the next one.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">Product</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/library" className="hover:text-ink">Skill library</Link></li>
            <li><Link href="/pricing" className="hover:text-ink">Pricing</Link></li>
            <li><Link href="/docs" className="hover:text-ink">API &amp; CLI docs</Link></li>
            <li><Link href="/console" className="hover:text-ink">Console</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">Developers</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/docs#quickstart" className="hover:text-ink">Quickstart</Link></li>
            <li><Link href="/docs#feedback" className="hover:text-ink">Feedback contract</Link></li>
            <li><a href="/api/health" className="hover:text-ink">Health endpoint</a></li>
            <li><a href="https://github.com/slomo-b/skilldesk" className="hover:text-ink" target="_blank" rel="noreferrer noopener">GitHub</a></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">Contact</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><a href="mailto:contact@mo-freelancer.ch" className="hover:text-ink">contact@mo-freelancer.ch</a></li>
            <li><Link href="/docs#attribution" className="hover:text-ink">Sources &amp; licenses</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col justify-between gap-2 px-5 py-5 text-xs text-muted sm:flex-row sm:px-8">
          <span>© {new Date().getFullYear()} SkillDesk. Operated on motherhost infrastructure in the EU.</span>
          <span>Skill content remains under its upstream license.</span>
        </div>
      </div>
    </footer>
  );
}
