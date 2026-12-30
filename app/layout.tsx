import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
const sans = Geist({ variable: "--sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--mono", subsets: ["latin"] });
export async function generateMetadata(): Promise<Metadata> {
  const base =
    process.env.PAGES_URL ??
    "https://" + ((await headers()).get("host") || "localhost") + "/";
  const image = new URL("og.png", base).href;
  const title = "Mars Watch · Orbital survey log";
  const description =
    "Inspect unusual landforms in Mars Reconnaissance Orbiter images and follow the survey, one observation at a time.";
  return {
    title,
    description,
    openGraph: { title, description, images: [image] },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={sans.variable + " " + mono.variable}>{children}</body>
    </html>
  );
}
