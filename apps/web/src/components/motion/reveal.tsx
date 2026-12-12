/**
 * Plain wrapper (it used to fade content in on scroll; removed for a calmer, standard feel: owner, 2026-12-12).
 * Kept so existing sections need no change.
 */
export function Reveal({
  children,
  className,
  as = 'div',
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: 'div' | 'li' | 'section';
}) {
  const Tag = as;
  return <Tag className={className}>{children}</Tag>;
}
