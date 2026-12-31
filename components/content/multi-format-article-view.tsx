'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowUpRight,
  CheckSquare,
  Clock,
  Expand,
  ExternalLink,
  FileText,
  Headphones,
  Mail,
  MapPin,
  Pause,
  Phone,
  Play,
  Printer,
  Quote,
  ShieldCheck,
  Square,
  User,
} from 'lucide-react';
import { sanitizePublicHref } from '@tuanmjnh/tm-core';
import { toast } from 'sonner';
import type {
  PageTemplate,
  PublicBootstrapDTO,
  PublicContentPageDTO,
  PublicContentSummaryDTO,
} from '@/lib/api/schemas';
import { prepareEditorialHtml } from '@/lib/content/html-headings';
import { Button } from '@/components/ui/button';
import { ResponsiveImage } from '@/components/site/responsive-image';
import {
  ImageLightbox,
  type LightboxSlide,
} from '@/components/site/image-lightbox';
import { RichContentRenderer } from '@/components/content/rich-content-renderer';
import { ProductModelViewerLazy } from '@/components/product-3d/product-model-viewer-lazy';
import { SectionRegistry } from '@/components/content/section-registry';
import { ContentCard } from '@/components/content/content-card';
import {
  FormatIcon,
  getFormatLabel,
} from '@/components/content/article-format-meta';
import { useLocale } from '@/components/i18n/locale-provider';
import { ShareMenu } from '@/components/site/share-menu';
import { formatDate } from '@/lib/i18n/formatters';
import { formatArticleCategoryLabel } from '@/lib/storefront/display-labels';
import { cn } from '@/lib/utils';

function getPageTemplateLabel(
  template: PageTemplate | undefined,
  isEn: boolean
): string {
  switch (template) {
    case 'policy':
      return isEn ? 'Official Policy' : 'Chính sách chính thức';
    case 'landing':
      return isEn ? 'Overview Page' : 'Trang giới thiệu';
    case 'contact':
      return isEn ? 'Contact Directory' : 'Thông tin liên hệ';
    default:
      return isEn ? 'Information Page' : 'Trang thông tin';
  }
}

function extractFirstSafeHref(html: string): string {
  const match = /<a[^>]+href=["']([^"']+)["']/i.exec(html);
  if (!match?.[1]) return '/products';
  const cleaned = sanitizePublicHref(match[1]);
  if (
    cleaned &&
    (cleaned.startsWith('/') ||
      cleaned.startsWith('https://') ||
      cleaned.startsWith('http://'))
  ) {
    return cleaned;
  }
  return '/products';
}

const GUIDE_STEPS_VI = [
  {
    title: 'Đo diện tích sàn & tính hệ số phủ 22%',
    detail:
      'Ví dụ phòng 18 m² cần tối thiểu 4 m² bề mặt tiêu âm (tương đương 3 bộ Atelier Panel 4 tấm).',
  },
  {
    title: 'Xác định vùng phản xạ bậc nhất',
    detail:
      'Đặt tấm tại hai bức tường song song vị trí ngồi và phía sau màn hình ở cao độ ngang tai (90–150 cm).',
  },
  {
    title: 'Lau sạch bề mặt tường khô thoáng',
    detail:
      'Làm sạch bụi sơn trước khi dán băng keo định vị 3M VHB hoặc thanh ray cài nhôm ẩn.',
  },
  {
    title: 'Canh khe hở đồng đều 4 mm giữa các mô-đun',
    detail:
      'Xoay vuông góc 90° xen kẽ giữa các tấm để tạo hiệu ứng rãnh kiến trúc và tán âm đều hơn.',
  },
  {
    title: 'Kiểm tra âm vang bằng tiếng vỗ tay',
    detail:
      'Đứng giữa phòng vỗ tay một nhịp — tiếng dội kim loại biến mất cho thấy RT60 đã đạt ngưỡng làm việc.',
  },
];

const GUIDE_STEPS_EN = [
  {
    title: 'Measure floor area & calculate 22% target coverage',
    detail:
      'An 18 m² studio requires ~4 m² of acoustic surface (3 four-panel Atelier sets).',
  },
  {
    title: 'Locate first-reflection wall zones',
    detail:
      'Position panels along side walls and behind displays at seated ear height (90–150 cm).',
  },
  {
    title: 'Clean and dry wall substrate',
    detail:
      'Wipe dust from concrete or painted drywall before applying 3M VHB strips or hidden Z-clips.',
  },
  {
    title: 'Maintain consistent 4 mm architectural reveals',
    detail:
      'Alternate horizontal and vertical flute orientation to diffuse reflections evenly.',
  },
  {
    title: 'Verify decay with a clap test',
    detail:
      'Clap sharply in the room center — crisp, flutter-free decay confirms studio-ready RT60.',
  },
];

const VIDEO_CHAPTERS_VI = [
  {
    time: '00:00',
    title: 'Mở hộp & kiểm tra ngàm kẹp C-Clamp',
    summary:
      'Giới thiệu thân nhôm đúc nguyên khối, vòng bi thép gia công CNC và đệm cao su bảo vệ mặt bàn dày 12–65 mm.',
  },
  {
    time: '01:45',
    title: 'Gắn ngàm tháo nhanh VESA 75/100',
    summary:
      'Siết 4 ốc M4 vào mặt sau màn hình trước khi trượt khớp khóa tự động lên đầu tay nâng.',
  },
  {
    time: '03:20',
    title: 'Cân chỉnh mô-men lò xo xoắn cơ khí',
    summary:
      'Dùng khóa lục giác 5 mm xoay chiều (+) hoặc (-) sao cho màn hình đứng yên ở mọi cao độ.',
  },
  {
    time: '05:10',
    title: 'Đi dây ẩn & kiểm tra xoay dọc 90°',
    summary:
      'Luồn cáp USB-C / DisplayPort vào nắp trượt dưới thân tay nâng, chừa độ chùng 12 cm tại khớp khuỷu.',
  },
];

const VIDEO_CHAPTERS_EN = [
  {
    time: '00:00',
    title: 'Unboxing & C-Clamp Desk Mount Inspection',
    summary:
      'Overview of the die-cast aluminum arm, machined steel bearings, and EPDM desk pad for 12–65 mm desks.',
  },
  {
    time: '01:45',
    title: 'Quick-Release VESA 75/100 Plate Setup',
    summary:
      'Mount the quick-release plate with four M4 screws before locking onto the articulated head.',
  },
  {
    time: '03:20',
    title: 'Calibrating Mechanical Torsion Tension',
    summary:
      'Use the 5 mm hex key to turn (+) or (-) until the monitor floats effortlessly at any height.',
  },
  {
    time: '05:10',
    title: 'Hidden Cable Routing & 90° Portrait Check',
    summary:
      'Snap DisplayPort and USB-C cables into the under-arm channels leaving 12 cm slack at the elbow.',
  },
];

export function MultiFormatArticleView({
  article,
  relatedArticles,
  siblingPages = [],
  contact,
  brandName,
}: {
  article: PublicContentPageDTO;
  relatedArticles: PublicContentSummaryDTO[];
  siblingPages?: PublicContentPageDTO[];
  contact?: PublicBootstrapDTO['contact'];
  brandName?: string;
}) {
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);
  const [coverLightboxOpen, setCoverLightboxOpen] = React.useState(false);
  const [checkedSteps, setCheckedSteps] = React.useState<number[]>([]);
  const [activeChapter, setActiveChapter] = React.useState(0);
  const [audioPlaying, setAudioPlaying] = React.useState(false);
  const [activeAudioSeg, setActiveAudioSeg] = React.useState(0);

  React.useEffect(() => {
    if (!audioPlaying || article.format !== 'audio') return;
    const timer = window.setInterval(() => {
      setActiveAudioSeg((prev) => (prev + 1) % 3);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [audioPlaying, article.format]);

  const isCmsPage = article.contentKind === 'page';

  const gallerySlides = React.useMemo<LightboxSlide[]>(
    () =>
      article.gallery.map((img, idx) => ({
        media: img,
        caption: `${String(idx + 1).padStart(2, '0')}. ${img.alt}`,
      })),
    [article.gallery]
  );

  const coverSlides = React.useMemo<LightboxSlide[]>(
    () =>
      article.cover
        ? [{ media: article.cover, caption: article.cover.alt || article.title }]
        : [],
    [article.cover, article.title]
  );

  const { headings } = React.useMemo(
    () => prepareEditorialHtml(article.bodyHtml),
    [article.bodyHtml]
  );

  const primaryResourceHref = React.useMemo(
    () => extractFirstSafeHref(article.bodyHtml),
    [article.bodyHtml]
  );

  const published = formatDate(article.publishedAt, locale);
  const updated = formatDate(article.updatedAt, locale);
  const showUpdatedSeparately =
    Boolean(updated) && Boolean(published) && updated !== published;
  const formatLabel = getFormatLabel(article.format, dict);
  const guideSteps = isEn ? GUIDE_STEPS_EN : GUIDE_STEPS_VI;
  const videoChapters = isEn ? VIDEO_CHAPTERS_EN : VIDEO_CHAPTERS_VI;

  function handlePrint() {
    if (typeof window === 'undefined') return;
    try {
      window.print();
    } catch {
      toast.error(
        isEn
          ? 'Printing is blocked in this preview window.'
          : 'Trình duyệt xem trước đang chặn chức năng in.'
      );
    }
  }

  function toggleStep(index: number) {
    setCheckedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  }

  const hasSidebarToc = headings.length >= 2;
  const showSupplementaryGallery =
    article.format !== 'gallery' && article.gallery.length > 0;

  /* -------------------------------------------------------------------------- */
  /* DEDICATED CMS STATIC PAGE LAYOUT (contentKind === 'page')                  */
  /* -------------------------------------------------------------------------- */
  if (isCmsPage) {
    const templateLabel = getPageTemplateLabel(article.pageTemplate, isEn);

    return (
      <div className="space-y-12">
        <header className="mx-auto max-w-5xl space-y-5 border-b border-border pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                <FileText className="size-3.5" aria-hidden="true" />
                <span>{templateLabel}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-text-secondary">
                /{article.slug}
              </span>
              {(updated || published) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isEn ? 'Updated' : 'Cập nhật'}: {updated || published}
                  </span>
                </>
              )}
              {article.readingTimeMinutes && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tm-tabular">
                    <Clock className="size-3" aria-hidden="true" />
                    {article.readingTimeMinutes} {dict.common.minuteRead}
                  </span>
                </>
              )}
              {typeof article.wordCount === 'number' &&
                article.wordCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tm-tabular">
                      ~{article.wordCount.toLocaleString(isEn ? 'en-US' : 'vi-VN')}{' '}
                      {isEn ? 'words' : 'từ'}
                    </span>
                  </>
                )}
            </p>

            <div className="flex items-center gap-2 print:hidden">
              <ShareMenu
                variant="button"
                size="sm"
                title={article.seo?.title || article.title}
                description={article.seo?.description || article.excerpt}
                path={article.canonicalPath}
                imageUrl={article.cover?.url}
                brandName={brandName}
                label={dict.articles.shareArticle}
                triggerClassName="h-8 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="h-8 gap-1.5 text-xs whitespace-nowrap"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'Print / PDF' : 'In / Lưu PDF'}</span>
              </Button>
            </div>
          </div>

          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
            {article.title}
          </h1>

          {article.excerpt && (
            <p className="max-w-3xl text-base leading-relaxed text-text-secondary sm:text-lg">
              {article.excerpt}
            </p>
          )}

          {article.tags.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              {article.tags.map((tag, idx) => (
                <React.Fragment key={tag}>
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  <span className="font-mono text-text-secondary">{tag}</span>
                </React.Fragment>
              ))}
            </p>
          )}
        </header>

        <div className="mx-auto max-w-5xl space-y-10">
          {article.cover && (
            <div className="group relative tm-bento-surface p-3 sm:p-4">
              <button
                type="button"
                onClick={() => {
                  if (article.cover?.url) setCoverLightboxOpen(true);
                }}
                aria-label={
                  isEn ? 'View fullscreen image' : 'Xem ảnh toàn màn hình'
                }
                className={cn(
                  'block w-full rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  article.cover.url ? 'cursor-zoom-in' : 'cursor-default'
                )}
              >
                <ResponsiveImage
                  media={article.cover}
                  preset="detail"
                  aspectClass="aspect-[16/9]"
                  priority
                  sizes="(max-width: 1024px) 100vw, 960px"
                />
              </button>
              <ImageLightbox
                slides={coverSlides}
                open={coverLightboxOpen}
                initialIndex={0}
                onClose={() => setCoverLightboxOpen(false)}
              />
            </div>
          )}

          <div
            className={cn(
              'grid grid-cols-1 gap-8',
              (hasSidebarToc || siblingPages.length > 0) && 'lg:grid-cols-12'
            )}
          >
            {(hasSidebarToc || siblingPages.length > 0) && (
              <aside className="space-y-5 lg:col-span-4 print:hidden">
                {hasSidebarToc && (
                  <nav
                    aria-label={
                      isEn ? 'Document sections' : 'Nội dung chính trên trang'
                    }
                    className="tm-bento-surface p-5 space-y-3 lg:sticky lg:top-20"
                  >
                    <p className="text-xs font-semibold text-foreground">
                      {isEn ? 'Document sections' : 'Mục lục nội dung'}
                    </p>
                    <ul className="space-y-2 text-xs">
                      {headings.map((h) => (
                        <li
                          key={h.id}
                          className={h.level === 3 ? 'pl-3' : undefined}
                        >
                          <a
                            href={`#${h.id}`}
                            className={cn(
                              'block leading-relaxed transition-colors hover:text-primary',
                              h.level === 3
                                ? 'text-text-muted'
                                : 'font-medium text-text-secondary'
                            )}
                          >
                            {h.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}

                {siblingPages.length > 0 && (
                  <div className="tm-bento-surface p-5 space-y-3">
                    <p className="text-xs font-semibold text-foreground">
                      {isEn ? 'Official pages & policies' : 'Tài liệu & Chính sách khác'}
                    </p>
                    <ul className="divide-y divide-border/70 text-xs">
                      {siblingPages.map((pg) => (
                        <li key={pg.slug} className="py-2 first:pt-0 last:pb-0">
                          <Link
                            href={pg.canonicalPath}
                            className="flex items-center justify-between gap-2 text-text-secondary transition-colors hover:text-primary"
                          >
                            <span className="font-medium leading-snug">
                              {pg.title}
                            </span>
                            <ArrowUpRight
                              className="size-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            )}

            <div
              className={cn(
                hasSidebarToc || siblingPages.length > 0
                  ? 'lg:col-span-8 space-y-8'
                  : 'w-full space-y-8'
              )}
            >
              {article.model3d && (
                <div className="tm-bento-surface overflow-hidden p-2 sm:p-3">
                  <ProductModelViewerLazy
                    model3d={article.model3d}
                    productName={article.title}
                    posterMedia={article.cover}
                  />
                </div>
              )}

              <div className="tm-bento-surface p-6 sm:p-8">
                <RichContentRenderer html={article.bodyHtml} />
              </div>

              {article.blocks.length > 0 && (
                <SectionRegistry blocks={article.blocks} />
              )}

              {showSupplementaryGallery && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-foreground">
                    {dict.articles.photoGallery} ({article.gallery.length})
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {article.gallery.map((img, idx) => (
                      <button
                        key={`${img.url ?? idx}-${idx}`}
                        type="button"
                        onClick={() => setLightboxIdx(idx)}
                        className="group tm-bento-surface overflow-hidden p-1.5 text-left hover:border-primary/45 cursor-pointer"
                      >
                        <ResponsiveImage
                          media={img}
                          preset="card"
                          aspectClass="aspect-[4/3]"
                          className=""
                        />
                      </button>
                    ))}
                  </div>
                  <ImageLightbox
                    slides={gallerySlides}
                    open={lightboxIdx !== null}
                    initialIndex={lightboxIdx ?? 0}
                    onClose={() => setLightboxIdx(null)}
                  />
                </div>
              )}

              {/* Direct support & official verification card */}
              {contact && (
                <div className="tm-bento-surface p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                    <div className="space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        <ShieldCheck className="size-4" aria-hidden="true" />
                        <span>
                          {isEn
                            ? 'Official customer support'
                            : 'Hỗ trợ & xác thực thông tin chính thức'}
                        </span>
                      </p>
                      <h2 className="text-base font-semibold text-foreground">
                        {brandName || 'TM-Site'}
                      </h2>
                    </div>

                    <div className="flex flex-wrap gap-2 print:hidden">
                      <Button asChild size="sm" variant="outline">
                        <Link href="/orders/lookup">
                          <span>{dict.orderLookup.title}</span>
                        </Link>
                      </Button>
                      <Button asChild size="sm">
                        <Link href="/contact">
                          <span>{dict.common.contact}</span>
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <Phone
                        className="mt-0.5 size-3.5 shrink-0 text-text-muted"
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-text-muted">Hotline</dt>
                        <dd className="font-mono font-medium text-foreground tm-tabular">
                          {contact.phone}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Mail
                        className="mt-0.5 size-3.5 shrink-0 text-text-muted"
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-text-muted">Email</dt>
                        <dd className="font-medium text-foreground">
                          {contact.email}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 sm:col-span-2">
                      <MapPin
                        className="mt-0.5 size-3.5 shrink-0 text-text-muted"
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-text-muted">
                          {isEn ? 'Address & Hours' : 'Địa chỉ & Giờ làm việc'}
                        </dt>
                        <dd className="text-foreground">
                          {contact.address} · {contact.hours}
                        </dd>
                      </div>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recommended articles */}
        {relatedArticles.length > 0 && (
          <section className="mx-auto max-w-5xl border-t border-border pt-10 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {isEn ? 'Recommended articles' : 'Bài viết kỹ thuật gợi ý'}
              </h2>
              <Link
                href="/articles"
                className="text-sm font-medium text-primary hover:underline"
              >
                {dict.common.viewAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedArticles.slice(0, 3).map((item) => (
                <ContentCard key={item.id} article={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* FULL MULTI-FORMAT EDITORIAL ARTICLE LAYOUT (contentKind === 'article')     */
  /* -------------------------------------------------------------------------- */
  return (
    <div className="space-y-12">
      {/* Header */}
      <header className="mx-auto max-w-4xl space-y-5 border-b border-border pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <FormatIcon format={article.format} />
              <span>{formatLabel}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatArticleCategoryLabel(article.category, locale)}</span>
            {published && (
              <>
                <span aria-hidden="true">·</span>
                <span>{published}</span>
              </>
            )}
            {showUpdatedSeparately && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? 'Updated' : 'Cập nhật'}: {updated}
                </span>
              </>
            )}
            {article.readingTimeMinutes && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tm-tabular">
                  <Clock className="size-3" aria-hidden="true" />
                  {article.readingTimeMinutes} {dict.common.minuteRead}
                </span>
              </>
            )}
            {typeof article.wordCount === 'number' && article.wordCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tm-tabular">
                  ~{article.wordCount.toLocaleString(isEn ? 'en-US' : 'vi-VN')}{' '}
                  {isEn ? 'words' : 'từ'}
                </span>
              </>
            )}
            {article.author && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <User className="size-3" aria-hidden="true" />
                  <span>{article.author}</span>
                </span>
              </>
            )}
          </p>

          <div className="flex items-center gap-2 print:hidden">
            <ShareMenu
              variant="button"
              size="sm"
              title={article.seo?.title || article.title}
              description={article.seo?.description || article.excerpt}
              path={article.canonicalPath}
              imageUrl={article.cover?.url}
              brandName={brandName}
              label={dict.articles.shareArticle}
              triggerClassName="h-8 text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="h-8 gap-1.5 text-xs whitespace-nowrap"
            >
              <Printer className="size-3.5" aria-hidden="true" />
              <span>{isEn ? 'Print' : 'In bài'}</span>
            </Button>
          </div>
        </div>

        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
          {article.title}
        </h1>

        <p className="max-w-3xl text-base leading-relaxed text-text-secondary sm:text-lg">
          {article.excerpt}
        </p>

        {article.tags.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
            {article.tags.map((tag, idx) => (
              <React.Fragment key={tag}>
                {idx > 0 && <span aria-hidden="true">/</span>}
                <Link
                  href={`/articles?q=${encodeURIComponent(tag)}`}
                  className="font-mono text-text-secondary transition-colors hover:text-primary"
                >
                  #{tag}
                </Link>
              </React.Fragment>
            ))}
          </p>
        )}
      </header>

      {/* Format-specific primary showcase */}
      <div className="mx-auto max-w-4xl space-y-8">
        {/* FORMAT: QUOTE */}
        {article.format === 'quote' && (
          <figure className="tm-bento-surface p-7 sm:p-10 space-y-5">
            <Quote
              className="size-7 text-primary opacity-80"
              aria-hidden="true"
            />
            <blockquote className="text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
              {isEn
                ? '“Good studio tools stay quiet, honor honest materials, and remain repairable long after trends fade.”'
                : '“Thiết bị kiến trúc đúng nghĩa luôn giữ sự tĩnh lặng, tôn trọng vật liệu thật và có thể sửa chữa, đồng hành bền bỉ qua nhiều năm.”'}
            </blockquote>
            <figcaption className="text-xs font-medium text-text-muted">
              {article.author ?? 'TM-Site Design Team'}
            </figcaption>
          </figure>
        )}

        {/* FORMAT: AUDIO */}
        {article.format === 'audio' && (
          <div className="tm-bento-surface p-6 sm:p-8 space-y-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-subtle text-primary">
                <Headphones className="size-7" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-medium text-primary">
                  {dict.articles.audioBriefing} · 14:20
                </p>
                <h2 className="text-lg font-semibold leading-snug text-foreground">
                  {article.title}
                </h2>
                <p className="text-xs text-text-muted">
                  {article.author ?? 'TM-Site Lab'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={audioPlaying ? 'outline' : 'default'}
                onClick={() => setAudioPlaying((p) => !p)}
                className="shrink-0 self-start sm:self-center"
              >
                {audioPlaying ? (
                  <>
                    <Pause className="size-4" aria-hidden="true" />
                    <span>{isEn ? 'Pause notes' : 'Tạm dừng'}</span>
                  </>
                ) : (
                  <>
                    <Play className="size-4" aria-hidden="true" />
                    <span>{isEn ? 'Play briefing' : 'Nghe tóm tắt'}</span>
                  </>
                )}
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 border-t border-border pt-4 sm:grid-cols-3">
              {[
                {
                  t: '00:00',
                  label: isEn
                    ? 'Ambient noise baseline'
                    : 'Đo độ ồn nền phòng kính',
                },
                {
                  t: '04:20',
                  label: isEn
                    ? 'Fluted PET absorption'
                    : 'Cân bằng tiêu âm & tán âm',
                },
                {
                  t: '09:15',
                  label: isEn
                    ? 'Silent LED driver design'
                    : 'Bộ nguồn LED không tiếng rít',
                },
              ].map((seg, idx) => {
                const isActive = activeAudioSeg === idx;
                return (
                  <button
                    key={seg.t}
                    type="button"
                    onClick={() => {
                      setActiveAudioSeg(idx);
                      setAudioPlaying(true);
                    }}
                    className={cn(
                      'rounded-lg border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                      isActive && audioPlaying
                        ? 'border-primary bg-[var(--accent-selected)]'
                        : isActive
                          ? 'border-primary/50 bg-subtle/70'
                          : 'border-border bg-subtle/40 hover:border-primary/40 hover:bg-subtle/70'
                    )}
                  >
                    <span className="font-mono font-semibold text-primary">
                      {seg.t}
                    </span>
                    <p className="mt-0.5 text-text-secondary">{seg.label}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* FORMAT: LINK */}
        {article.format === 'link' && (
          <div className="tm-bento-surface flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>{dict.articles.externalResource}</span>
              </p>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {article.title}
              </h2>
              <p className="text-xs font-mono text-text-muted break-all">
                {primaryResourceHref}
              </p>
            </div>
            {primaryResourceHref.startsWith('/') ? (
              <Button asChild className="shrink-0 self-start sm:self-center">
                <Link href={primaryResourceHref}>
                  <span>{dict.articles.openResource}</span>
                  <ExternalLink className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button asChild className="shrink-0 self-start sm:self-center">
                <a
                  href={primaryResourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{dict.articles.openResource}</span>
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              </Button>
            )}
          </div>
        )}

        {/* FORMAT: VIDEO */}
        {article.format === 'video' && (
          <div className="tm-bento-surface overflow-hidden">
            <div className="relative aspect-[16/9] w-full bg-subtle">
              {article.cover?.url && (
                <Image
                  src={article.cover.url}
                  alt={article.title}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 896px"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white space-y-3">
                <div className="flex items-center gap-2 text-xs text-white/80">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Play className="size-3.5 fill-current" aria-hidden="true" />
                    {videoChapters[activeChapter]?.time}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{dict.articles.videoChapters}</span>
                </div>
                <h2 className="text-lg font-semibold sm:text-xl">
                  {videoChapters[activeChapter]?.title}
                </h2>
                <p className="max-w-2xl text-xs leading-relaxed text-white/85 sm:text-sm">
                  {videoChapters[activeChapter]?.summary}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              {videoChapters.map((chap, idx) => {
                const active = idx === activeChapter;
                return (
                  <button
                    key={chap.time}
                    type="button"
                    onClick={() => setActiveChapter(idx)}
                    className={cn(
                      'p-4 text-left transition-colors cursor-pointer space-y-1',
                      active
                        ? 'bg-[var(--accent-selected)]'
                        : 'hover:bg-subtle/60'
                    )}
                  >
                    <span className="font-mono text-xs font-semibold text-primary">
                      {chap.time}
                    </span>
                    <p className="text-xs font-medium leading-snug text-foreground line-clamp-2">
                      {chap.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* FORMAT: GALLERY */}
        {article.format === 'gallery' && article.gallery.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">
                {dict.articles.photoGallery} ({article.gallery.length})
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLightboxIdx(0)}
                className="h-8 gap-1.5 text-xs"
              >
                <Expand className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'Open slideshow' : 'Xem slideshow'}</span>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {article.gallery.map((img, idx) => (
                <button
                  key={`${img.url ?? idx}-${idx}`}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className={cn(
                    'group tm-bento-surface overflow-hidden p-2 text-left transition-colors duration-200 hover:border-primary/45 cursor-pointer',
                    idx === 0 && 'sm:col-span-2 lg:col-span-2'
                  )}
                >
                  <div className="relative">
                    <ResponsiveImage
                      media={img}
                      preset={idx === 0 ? 'detail' : 'card'}
                      aspectClass={idx === 0 ? 'aspect-[16/9]' : 'aspect-[4/3]'}
                      priority={idx === 0}
                      sizes={
                        idx === 0
                          ? '(max-width: 768px) 100vw, 66vw'
                          : '(max-width: 768px) 100vw, 33vw'
                      }
                      className=""
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-2.5 inline-flex size-8 items-center justify-center rounded-lg border border-white/20 bg-black/45 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100"
                    >
                      <Expand className="size-3.5" />
                    </span>
                  </div>
                  <p className="mt-2 truncate px-1 text-xs text-text-muted">
                    {String(idx + 1).padStart(2, '0')}. {img.alt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* FORMAT: STANDARD / GUIDE / QUOTE cover image */}
        {(article.format === 'standard' ||
          article.format === 'guide' ||
          article.format === 'quote') &&
          article.cover && (
            <div className="group relative tm-bento-surface p-3 sm:p-4">
              <button
                type="button"
                onClick={() => {
                  if (article.cover?.url) setCoverLightboxOpen(true);
                }}
                aria-label={
                  isEn ? 'View fullscreen image' : 'Xem ảnh toàn màn hình'
                }
                className={cn(
                  'block w-full rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  article.cover.url ? 'cursor-zoom-in' : 'cursor-default'
                )}
              >
                <ResponsiveImage
                  media={article.cover}
                  preset="detail"
                  aspectClass="aspect-[16/9]"
                  priority
                  sizes="(max-width: 1024px) 100vw, 896px"
                />
              </button>
              {article.cover.url && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setCoverLightboxOpen(true)}
                  aria-label={
                    isEn ? 'View fullscreen image' : 'Xem ảnh toàn màn hình'
                  }
                  className="absolute right-6 top-6 z-10 h-8 gap-1.5 rounded-lg px-2.5 text-xs tm-glass"
                >
                  <Expand className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {isEn ? 'Fullscreen' : 'Toàn màn hình'}
                  </span>
                </Button>
              )}
              <ImageLightbox
                slides={coverSlides}
                open={coverLightboxOpen}
                initialIndex={0}
                onClose={() => setCoverLightboxOpen(false)}
              />
            </div>
          )}

        {/* FORMAT: GUIDE Interactive Checklist */}
        {article.format === 'guide' && (
          <div className="tm-bento-surface p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">
                {dict.articles.stepGuide}
              </h2>
              <span className="font-mono text-xs text-primary tm-tabular">
                {checkedSteps.length} / {guideSteps.length}
              </span>
            </div>
            <ol className="space-y-3">
              {guideSteps.map((step, idx) => {
                const done = checkedSteps.includes(idx);
                return (
                  <li key={step.title}>
                    <button
                      type="button"
                      onClick={() => toggleStep(idx)}
                      className={cn(
                        'flex w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors cursor-pointer',
                        done
                          ? 'border-primary/40 bg-[var(--accent-selected)]'
                          : 'border-border bg-elevated hover:border-[var(--border-strong)]'
                      )}
                    >
                      {done ? (
                        <CheckSquare
                          className="mt-0.5 size-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="mt-0.5 size-4 shrink-0 text-text-muted"
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-1">
                        <p
                          className={cn(
                            'text-sm font-semibold',
                            done
                              ? 'text-text-muted line-through'
                              : 'text-foreground'
                          )}
                        >
                          {String(idx + 1).padStart(2, '0')}. {step.title}
                        </p>
                        <p className="text-xs leading-relaxed text-text-secondary">
                          {step.detail}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Body + sticky Table of Contents (for ALL formats with >=2 h2/h3 headings) */}
        <div
          className={cn(
            'grid grid-cols-1 gap-8',
            hasSidebarToc && 'lg:grid-cols-12'
          )}
        >
          {hasSidebarToc && (
            <aside className="lg:col-span-4 print:hidden">
              <nav
                aria-label={dict.articles.tableOfContents}
                className="tm-bento-surface p-5 space-y-3 lg:sticky lg:top-20"
              >
                <p className="text-xs font-semibold text-foreground">
                  {dict.articles.tableOfContents}
                </p>
                <ul className="space-y-2 text-xs">
                  {headings.map((h) => (
                    <li
                      key={h.id}
                      className={h.level === 3 ? 'pl-3' : undefined}
                    >
                      <a
                        href={`#${h.id}`}
                        className={cn(
                          'block leading-relaxed transition-colors hover:text-primary',
                          h.level === 3
                            ? 'text-text-muted'
                            : 'font-medium text-text-secondary'
                        )}
                      >
                        {h.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>
          )}

          <div
            className={cn(
              hasSidebarToc ? 'lg:col-span-8 space-y-8' : 'w-full space-y-8'
            )}
          >
            {article.model3d && (
              <div className="mb-8 overflow-hidden rounded-xl border border-border bg-elevated p-2 sm:p-3">
                <ProductModelViewerLazy
                  model3d={article.model3d}
                  productName={article.title}
                  posterMedia={article.cover}
                />
              </div>
            )}

            <RichContentRenderer html={article.bodyHtml} />

            {article.blocks.length > 0 && (
              <div className="pt-2">
                <SectionRegistry blocks={article.blocks} />
              </div>
            )}

            {/* Supplementary gallery on non-gallery articles */}
            {showSupplementaryGallery && (
              <div className="border-t border-border pt-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    {dict.articles.photoGallery} ({article.gallery.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(0)}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    {isEn ? 'Open slideshow' : 'Xem slideshow'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {article.gallery.map((img, idx) => (
                    <button
                      key={`${img.url ?? idx}-${idx}`}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="group tm-bento-surface overflow-hidden p-1.5 text-left transition-colors hover:border-primary/45 cursor-pointer"
                    >
                      <ResponsiveImage
                        media={img}
                        preset="card"
                        aspectClass="aspect-[4/3]"
                        className=""
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Editorial Metadata & Author Information Card */}
            <div className="tm-bento-surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-foreground">
                  {article.author || brandName || 'TM-Site Editorial Team'}
                </p>
                <p className="text-xs text-text-muted">
                  {article.category}
                  {published ? ` · ${isEn ? 'Published' : 'Xuất bản'}: ${published}` : ''}
                  {showUpdatedSeparately
                    ? ` · ${isEn ? 'Updated' : 'Cập nhật'}: ${updated}`
                    : ''}
                </p>
              </div>
              <Link
                href="/articles"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap print:hidden"
              >
                <span>{dict.common.viewAll}</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {(article.format === 'gallery' || showSupplementaryGallery) &&
          article.gallery.length > 0 && (
            <ImageLightbox
              slides={gallerySlides}
              open={lightboxIdx !== null}
              initialIndex={lightboxIdx ?? 0}
              onClose={() => setLightboxIdx(null)}
            />
          )}
      </div>

      {/* Related articles */}
      {relatedArticles.length > 0 && (
        <section className="border-t border-border pt-10 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {dict.articles.relatedArticles}
            </h2>
            <Link
              href="/articles"
              className="text-sm font-medium text-primary hover:underline"
            >
              {dict.common.viewAll}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedArticles.slice(0, 3).map((item) => (
              <ContentCard key={item.id} article={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
