import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicHomeResponseDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import {
  Reveal,
  ScrollDirectional,
  type ScrollMotionDirection,
} from '@/components/motion/motion-primitives';

export function BrandStorySection({
  story,
  locale = 'vi',
}: {
  story: PublicHomeResponseDTO['brandStory'];
  locale?: AppLocale;
}) {
  const isEn = locale === 'en';

  return (
    <SectionContainer id="story" className="overflow-x-clip">
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'Engineering principles' : 'Nguyên lý vận hành'}
          title={story.heading}
          description={story.summary}
          actions={
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{isEn ? 'About TM-Site' : 'Về công ty'}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
      </Reveal>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {story.pillars.map((pillar, idx) => {
          const dir: ScrollMotionDirection =
            idx % 3 === 0 ? 'left' : idx % 3 === 1 ? 'down' : 'right';
          return (
            <ScrollDirectional key={pillar.index} direction={dir} distance={34}>
              <div className="tm-bento-surface flex h-full flex-col justify-between gap-3 p-6">
                <div className="space-y-2.5">
                  <h3 className="text-base font-semibold text-foreground">
                    {pillar.index}. {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-text-secondary">
                    {pillar.description}
                  </p>
                </div>
              </div>
            </ScrollDirectional>
          );
        })}
      </div>
    </SectionContainer>
  );
}
