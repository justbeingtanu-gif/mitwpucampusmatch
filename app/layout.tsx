import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "find your campus match", description: "Your people might be closer than you think." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }