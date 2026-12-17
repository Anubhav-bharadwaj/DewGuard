import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PreferencesProvider } from "@/hooks/usePreferences";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DewGuard — Hyperlocal Crop & Indoor Risk Intelligence",
  description:
    "Detect the risk. Protect the harvest. Unified environmental intelligence for crop dew/frost risks and indoor condensation/mould-conducive conditions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F7F9F5] text-[#17251D]">
        <PreferencesProvider>{children}</PreferencesProvider>
      </body>
    </html>
  );
}
