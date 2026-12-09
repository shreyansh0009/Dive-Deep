"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Explore" },
  { href: "/several", label: "Several films" },
  { href: "/#how-it-works", label: "How it works" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="flex flex-wrap gap-x-8 gap-y-1 text-[0.95rem]">
        {LINKS.map(({ href, label }) => {
          const current = href === path;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "text-foreground/80 underline-offset-[6px] transition-colors hover:text-foreground hover:underline",
                  current && "text-foreground underline decoration-primary",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
