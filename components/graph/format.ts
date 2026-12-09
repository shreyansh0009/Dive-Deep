import type { NodeKind } from "@/lib/types";

/** The real score, labelled by the measure that produced it. */
export function scoreText(kind: NodeKind, score: number): string {
  return kind === "content" ? `Content match ${score.toFixed(2)}` : `Viewer link ${score.toFixed(1)}`;
}

export function titleWithYear(title: string, year: number | null): string {
  return year ? `${title} (${year})` : title;
}
