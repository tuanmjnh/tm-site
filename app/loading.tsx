import { SiteContainer } from '@/components/site/site-container';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductGridSkeleton } from '@/components/site/states';

export default function Loading() {
  return (
    <SiteContainer className="py-12 space-y-10">
      <div className="space-y-3 border-b border-border pb-8">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-2/3 max-w-lg" />
        <Skeleton className="h-4 w-1/2 max-w-md" />
      </div>
      <ProductGridSkeleton count={6} />
    </SiteContainer>
  );
}
