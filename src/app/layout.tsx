import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Darasani Enterprise | School Management",
  description: "School management and digital learning for Kenyan schools.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}