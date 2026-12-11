import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Darasani Enterprise | School Management & Digital Learning",
  description: "A connected school management and digital learning platform for Kenyan schools, supporting CBE from Grades 4–12.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}