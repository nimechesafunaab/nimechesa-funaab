import Image from "next/image";
import { cn } from "@/lib/utils";

/** Still of the real gear model from the hero camera: shown while loading, and wherever the live canvas is off. */
export function GearFallback({ className }: { className?: string }) {
  return (
    <Image
      src="/images/gear-fallback.webp"
      alt=""
      aria-hidden
      fill
      preload
      sizes="(min-width: 1024px) 58vw, 100vw"
      className={cn("object-contain", className)}
    />
  );
}
