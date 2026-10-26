import { MotionProvider } from "@/components/site/motion/primitives";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

/** Public site chrome: the same header and footer on every page. MechLab lives under /lab with its own layout. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <MotionProvider>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </MotionProvider>
  );
}
