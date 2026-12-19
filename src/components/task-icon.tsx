import {
  Bot,
  Briefcase,
  Bug,
  Compass,
  Database,
  FileStack,
  FlaskConical,
  Hammer,
  Megaphone,
  PenLine,
  Rocket,
  ScanSearch,
  ShieldCheck,
  Telescope,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  build: Hammer,
  debug: Bug,
  review: ScanSearch,
  test: FlaskConical,
  design: PenLine,
  plan: Compass,
  research: Telescope,
  write: PenLine,
  market: Megaphone,
  business: Briefcase,
  deploy: Rocket,
  secure: ShieldCheck,
  ai: Bot,
  data: Database,
  office: FileStack,
};

export function TaskTypeIcon({ slug, className }: { slug: string; className?: string }) {
  const Icon = ICONS[slug] ?? Hammer;
  return <Icon className={className} />;
}
