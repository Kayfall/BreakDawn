import { Analytics } from "@vercel/analytics/next";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "./style.css";
export const metadata = {
  title: "Break Dawn • The Dawn-Breakers",
  description:
    "Read and study Nabíl’s narrative of the early days of the Bahá’í Revelation.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
