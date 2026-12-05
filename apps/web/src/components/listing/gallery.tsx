import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';

export function Gallery({
  name,
  photos,
}: {
  name: string;
  photos: { url: string; thumb: string; caption: string | null }[];
}) {
  if (!photos.length) {
    return (
      <div className="h-48 overflow-hidden rounded-[14px] md:h-64">
        <ImageOrPlaceholder src={null} alt={name} />
      </div>
    );
  }
  const [first, ...rest] = photos;
  return (
    <div
      tabIndex={0}
      className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-[14px] md:grid md:h-80 md:grid-cols-4 md:grid-rows-2 md:overflow-hidden"
    >
      <figure className="h-56 w-[85%] shrink-0 snap-start overflow-hidden rounded-[14px] md:col-span-2 md:row-span-2 md:h-auto md:w-auto">
        <ImageOrPlaceholder src={first!.url} alt={first!.caption ?? `${name} photo 1`} />
      </figure>
      {rest.slice(0, 4).map((p, i) => (
        <figure
          key={p.url}
          className="h-56 w-[85%] shrink-0 snap-start overflow-hidden rounded-[14px] md:h-auto md:w-auto"
        >
          <ImageOrPlaceholder src={p.thumb} alt={p.caption ?? `${name} photo ${i + 2}`} />
        </figure>
      ))}
    </div>
  );
}
