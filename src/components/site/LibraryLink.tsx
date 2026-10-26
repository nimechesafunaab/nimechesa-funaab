import { BookOpen } from "lucide-react";
import { department } from "@/content/site/department";
import { cn } from "@/lib/utils";

/** The department library: an external site, always opened in a new tab. */
export function LibraryLink({ className, onClick }: { className?: string; onClick?: () => void }) {
  return (
    <a
      href={department.libraryUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-2 border-fern px-4 py-2 text-sm font-semibold text-fern transition-colors hover:bg-fern hover:text-white",
        className,
      )}
    >
      <BookOpen className="size-4" strokeWidth={2.25} />
      Library
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
