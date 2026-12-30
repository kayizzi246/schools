export interface ExamRank {
  /** PLE, UCE or UACE */
  code: string;
  /** What the letters stand for, in plain words. */
  exam: string;
  year: string;
  rank: number;
  of: number;
  /** "Top 1%": only for the best tenth of the schools. */
  top: string | null;
}

const NAME: Record<string, string> = {
  PLE: 'Primary leaving exam',
  UCE: 'O-Level exam',
  UACE: 'A-Level exam',
};

/** "PLE 2025: 10 of 15,329" in its parts; null for anything a school wrote in its own words. */
export function examRank(text: string | null | undefined): ExamRank | null {
  const m = /^(PLE|UCE|UACE) (\d{4}): ([\d,]+) of ([\d,]+)$/.exec(text?.trim() ?? '');
  if (!m) return null;
  const [rank, of] = [m[3]!, m[4]!].map((n) => Number(n.replace(/,/g, ''))) as [number, number];
  if (!rank || rank > of) return null;
  const share = Math.ceil((rank / of) * 100);
  return {
    code: m[1]!,
    exam: NAME[m[1]!]!,
    year: m[2]!,
    rank,
    of,
    top: share <= 10 ? `Top ${share}%` : null,
  };
}
