import { Poppins } from "next/font/google";
import { LabThemeRoot } from "@/components/shared/LabThemeRoot";
import { LabSidebar } from "@/components/shared/workspace/LabSidebar";
import { themeScript } from "@/lib/labTheme";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

/** MechLab chrome: the lab palette and Poppins (`.lab-theme` in globals.css), light or dark, and the course sidebar. */
export default function LabLayout({ children }: LayoutProps<"/lab">) {
  return (
    <div className={`lab-theme ${poppins.variable} flex flex-1 flex-col bg-background text-foreground lg:flex-row`}>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <LabThemeRoot fontClass={poppins.variable} />
      <LabSidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
