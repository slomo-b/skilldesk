import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: {
    default: "SkillDesk — The skill routing API for AI agents",
    template: "%s · SkillDesk",
  },
  description:
    "SkillDesk routes every agent task to the right reviewed skill, returns a usage contract and feedback loop, and learns from real outcomes.",
  icons: [{ url: "/icon.svg", type: "image/svg+xml" }],
  applicationName: "SkillDesk",
  openGraph: {
    title: "SkillDesk — The skill routing API for AI agents",
    description: "900+ reviewed skills, one routing API, and an outcome feedback loop that makes every route better.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}
