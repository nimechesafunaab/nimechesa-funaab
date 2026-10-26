import { LabThemeRoot } from "@/components/shared/LabThemeRoot";
import { LabSidebar } from "@/components/shared/workspace/LabSidebar";

/** MechLab chrome: the lab palette (`.lab-theme` in globals.css) and the course sidebar on every /lab page. */
export default function LabLayout({ children }: LayoutProps<"/lab">) {
  return (
    <div className="lab-theme flex flex-1 flex-col bg-background text-foreground lg:flex-row">
      <LabThemeRoot />
      <LabSidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
