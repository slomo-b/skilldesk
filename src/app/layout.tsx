import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: {
    default: "SkillDesk — der perfekte AI-Skill für jede Aufgabe",
    template: "%s · SkillDesk",
  },
  description:
    "SkillDesk ist eine durchsuchbare Bibliothek für AI-Agent-Skills mit Hybridsuche, API-Router, CLI und einem kleinen trainierten Decision-Modell.",
  icons: [{ url: "/icon.svg", type: "image/svg+xml" }],
  applicationName: "SkillDesk",
  openGraph: {
    title: "SkillDesk — Skill Routing API",
    description: "Hunderte kuratierte Agent-Skills. Eine API, die für jede Aufgabe den richtigen findet.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de">
      <body className="min-h-screen bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}
