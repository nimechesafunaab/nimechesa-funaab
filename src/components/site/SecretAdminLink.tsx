"use client";

import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";

/** Opens /admin after three quick clicks or taps. */
export function SecretAdminLink({ children }: { children: ReactNode }) {
  const router = useRouter();
  const clicks = useRef<number[]>([]);

  function handleClick() {
    const now = Date.now();
    clicks.current = [...clicks.current.filter((t) => now - t < 1000), now];
    if (clicks.current.length === 3) {
      clicks.current = [];
      router.push("/admin");
    }
  }

  return (
    <p onClick={handleClick} className="select-none">
      {children}
    </p>
  );
}
