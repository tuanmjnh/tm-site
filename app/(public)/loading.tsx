import { SiteContainer } from '@/components/site/site-container';

export default function PublicLoading() {
  return (
    <SiteContainer className="py-10 sm:py-14 space-y-8 animate-pulse">
      <div className="space-y-3">
        <div className="h-3 w-28 rounded bg-subtle" />
        <div className="h-9 w-2/3 max-w-md rounded-lg bg-subtle" />
        <div className="h-4 w-full max-w-xl rounded bg-subtle" />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="tm-bento-surface overflow-hidden p-4 space-y-4"
          >
            <div className="aspect-[4/3] w-full rounded-lg bg-subtle" />
            <div className="space-y-2">
              <div className="h-3 w-20 rounded bg-subtle" />
              <div className="h-5 w-4/5 rounded bg-subtle" />
              <div className="h-4 w-1/3 rounded bg-subtle" />
            </div>
          </div>
        ))}
      </div>
    </SiteContainer>
  );
}
