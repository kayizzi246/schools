/** A number, formatted (it used to count up; removed for a standard feel: owner, 2026-12-12). */
export function CountUp({ value }: { value: number }) {
  return <>{value.toLocaleString()}</>;
}
