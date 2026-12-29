import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "./style.css";
export const metadata = {
  title: "The Dawn-Breakers • Study Reader",
  description:
    "Read and study Nabíl’s narrative of the early days of the Bahá’í Revelation.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
