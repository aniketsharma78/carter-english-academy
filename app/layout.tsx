import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ),
  title: {
    default: "Carter English Academy — Your next chapter starts here",
    template: "%s | Carter English Academy",
  },
  description:
    "IELTS and spoken English coaching with Dr. Emily Carter. Small classes, personal feedback, and a clear path to confidence.",
  openGraph: {
    title: "Carter English Academy",
    description: "Learn confidently. Go further.",
    type: "website",
  },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
