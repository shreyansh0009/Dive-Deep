import Link from "next/link";
import { NavLinks } from "./nav-links";

/** Page width and side padding shared by every section. */
export const frame = "mx-auto w-full max-w-[1360px] px-5 md:px-10";

export function TopBar() {
  return (
    <header className="border-b border-foreground">
      <div className={`${frame} flex flex-wrap items-center justify-between gap-x-10 gap-y-2 py-5`}>
        <Link href="/" className="font-serif text-[1.75rem] leading-none tracking-tight">
          Dive Deep
        </Link>
        <NavLinks />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <p className={`${frame} py-8 text-[0.8rem] leading-relaxed text-muted-foreground`}>
        Data: <a href="https://grouplens.org/datasets/movielens/" className="underline underline-offset-2">MovieLens 32M and Tag Genome 2021</a> by
        GroupLens and collaborators (Harper &amp; Konstan 2015; Kotkov et al. 2021; Vig et al. 2012). Tag
        Genome is licensed CC BY-NC 3.0. Non-commercial use only. Not endorsed by GroupLens or the University
        of Minnesota.
      </p>
    </footer>
  );
}
