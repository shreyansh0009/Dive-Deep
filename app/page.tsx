import { Suspense } from "react";
import { Explorer } from "@/components/explore/explorer";
import { frame } from "@/components/site/chrome";

export default function Home() {
  return (
    <>
      <Suspense>
        <Explorer />
      </Suspense>
      <HowItWorks />
    </>
  );
}

const STEPS: [string, string][] = [
  [
    "Content",
    "Most films made before 2014 have scores for 1,084 descriptions from the Tag Genome, such as “dark”, “twist ending” or “talky”. Two films count as close when their scores rise and fall together across all of them.",
  ],
  [
    "Viewers",
    "From 32 million MovieLens ratings, a 4 or 5 counts as a like. A model trained on those likes learns how much liking one film points to each other film. This covers newer films too.",
  ],
  [
    "The graph",
    "The centre film’s twelve closest films by content and twelve by viewers fill the graph; a film without content scores gets twenty-four by viewers. Lines between neighbours show the strongest links among them.",
  ],
];

function HowItWorks() {
  return (
    <section id="how-it-works" className={`${frame} mt-24 scroll-mt-8`}>
      <h2 className="border-b border-foreground pb-3 font-sans text-[0.95rem] font-normal">How it works</h2>
      <div className="grid gap-x-12 gap-y-8 pt-8 md:grid-cols-3">
        {STEPS.map(([title, text]) => (
          <div key={title} className="flex flex-col gap-2">
            <h3 className="text-[1.35rem]">{title}</h3>
            <p className="max-w-[60ch] leading-relaxed text-foreground/80">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
