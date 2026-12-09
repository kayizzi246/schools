import { CategorySearchPage, categorySearchMetadata } from '@/components/search/category-search-page';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateMetadata = ({ searchParams }: Props) =>
  categorySearchMetadata('institutions', searchParams);

export default function Page({ searchParams }: Props) {
  return <CategorySearchPage category="institutions" searchParams={searchParams} />;
}
