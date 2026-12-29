'use client';

import * as React from 'react';
import {
  AtSign,
  Bookmark,
  Briefcase,
  Check,
  Copy,
  FileText,
  Globe,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  buildSharePlatformLinks,
  formatSharePostText,
  resolveAbsoluteShareUrl,
  truncateShareText,
  type SharePlatformId,
} from '@/lib/share/share-links';
import { copyTextToClipboard } from '@/lib/utils/clipboard';
import { cn } from '@/lib/utils';

export interface ShareMenuProps {
  title: string;
  description?: string;
  path: string;
  imageUrl?: string;
  brandName?: string;
  variant?: 'icon' | 'button';
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'right' | 'bottom' | 'left';
  size?: 'sm' | 'default';
  label?: string;
  className?: string;
  triggerClassName?: string;
}

const PLATFORM_ICON_MAP: Record<SharePlatformId, LucideIcon> = {
  facebook: Globe,
  x: AtSign,
  threads: MessageSquare,
  linkedin: Briefcase,
  telegram: Send,
  whatsapp: MessageCircle,
  reddit: FileText,
  pinterest: Bookmark,
  email: Mail,
};

const noopSubscribe = () => () => {};
const getClientOrigin = () =>
  typeof window !== 'undefined' ? window.location.origin : '';
const getServerOrigin = () => '';
const getClientCanShare = () =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function';
const getServerCanShare = () => false;

export function ShareMenu({
  title,
  description,
  path,
  imageUrl,
  brandName,
  variant = 'icon',
  align = 'end',
  side = 'bottom',
  size = 'sm',
  label,
  className,
  triggerClassName,
}: ShareMenuProps) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [open, setOpen] = React.useState(false);
  const origin = React.useSyncExternalStore(
    noopSubscribe,
    getClientOrigin,
    getServerOrigin
  );
  const canNativeShare = React.useSyncExternalStore(
    noopSubscribe,
    getClientCanShare,
    getServerCanShare
  );
  const [copiedMode, setCopiedMode] = React.useState<'link' | 'post' | 'zalo' | null>(null);

  const shareUrl = React.useMemo(
    () => resolveAbsoluteShareUrl(path, origin) || path,
    [path, origin]
  );

  const safePreviewImage = React.useMemo(
    () => resolveAbsoluteShareUrl(imageUrl, origin),
    [imageUrl, origin]
  );

  const cleanDescription = React.useMemo(
    () => (description ? truncateShareText(description, 160) : ''),
    [description]
  );

  const postText = React.useMemo(
    () =>
      formatSharePostText({
        url: shareUrl,
        title,
        description,
        brandName,
      }),
    [shareUrl, title, description, brandName]
  );

  const platforms = React.useMemo(
    () =>
      buildSharePlatformLinks({
        url: shareUrl,
        title,
        description,
        imageUrl: safePreviewImage || undefined,
        brandName,
      }),
    [shareUrl, title, description, safePreviewImage, brandName]
  );

  const displayHost = React.useMemo(() => {
    if (!origin) return path;
    try {
      return `${new URL(origin).hostname}${path.startsWith('/') ? path : `/${path}`}`;
    } catch {
      return path;
    }
  }, [origin, path]);

  function markCopied(mode: 'link' | 'post' | 'zalo') {
    setCopiedMode(mode);
    window.setTimeout(() => {
      setCopiedMode((curr) => (curr === mode ? null : curr));
    }, 2000);
  }

  async function handleCopyLink(e: React.MouseEvent) {
    e.stopPropagation();
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      markCopied('link');
      toast.success(
        isEn ? 'Link copied to clipboard.' : 'Đã sao chép liên kết.'
      );
      return;
    }
    toast.error(
      isEn
        ? 'Could not copy link. Please copy it manually.'
        : 'Không thể sao chép liên kết. Vui lòng thử lại.'
    );
  }

  async function handleCopyPost(mode: 'post' | 'zalo', e: React.MouseEvent) {
    e.stopPropagation();
    const ok = await copyTextToClipboard(postText);
    if (ok) {
      markCopied(mode);
      toast.success(
        mode === 'zalo'
          ? isEn
            ? 'Copied post & link. Paste directly into Zalo.'
            : 'Đã sao chép nội dung & liên kết để dán lên Zalo.'
          : isEn
            ? 'Copied post caption with link.'
            : 'Đã sao chép bài đăng kèm liên kết.'
      );
      return;
    }
    toast.error(
      isEn
        ? 'Could not copy post text.'
        : 'Không thể sao chép nội dung bài đăng.'
    );
  }

  async function handleNativeShare(e: React.MouseEvent) {
    e.stopPropagation();
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return;
    }
    try {
      await navigator.share({
        title,
        text: cleanDescription || title,
        url: shareUrl,
      });
      setOpen(false);
    } catch {
      // User dismissed native share sheet — stay silent
    }
  }

  function handleStopPropagation(e: React.MouseEvent) {
    e.stopPropagation();
  }

  const buttonLabel = label ?? (isEn ? 'Share' : 'Chia sẻ');
  const ariaLabel = isEn ? `Share ${title}` : `Chia sẻ ${title}`;

  const triggerNode =
    variant === 'icon' ? (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
        }}
        title={buttonLabel}
        aria-label={ariaLabel}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-lg border border-border bg-elevated/90 text-text-secondary backdrop-blur-md transition-colors duration-150 hover:border-primary/45 hover:text-foreground cursor-pointer',
          open && 'border-primary/60 text-primary',
          triggerClassName
        )}
      >
        <Share2 className="size-3.5" aria-hidden="true" />
      </button>
    ) : (
      <Button
        type="button"
        variant="outline"
        size={size}
        aria-label={ariaLabel}
        className={cn('gap-1.5 whitespace-nowrap', triggerClassName)}
      >
        <Share2 className="size-3.5" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </Button>
    );

  return (
    <div className={cn('inline-flex', className)} onClick={handleStopPropagation}>
      <Popover open={open} onOpenChange={setOpen}>
        {variant === 'icon' ? (
          <TooltipProvider delayDuration={180}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent side="left" className="text-xs">
                {buttonLabel}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
        )}

        <PopoverContent
          align={align}
          side={side}
          onClick={handleStopPropagation}
          className="w-80 max-w-[calc(100vw-2rem)] p-0 overflow-hidden"
        >
          {/* Preview card header */}
          <div className="flex items-start gap-3 bg-subtle/60 p-3.5">
            {safePreviewImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={safePreviewImage}
                alt={title}
                referrerPolicy="no-referrer"
                className="size-14 shrink-0 rounded-lg border border-border object-cover bg-elevated"
              />
            ) : (
              <div className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-text-muted">
                <Link2 className="size-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-semibold leading-snug text-foreground line-clamp-2">
                {title}
              </p>
              {cleanDescription && (
                <p className="text-[11px] leading-snug text-text-secondary line-clamp-2">
                  {cleanDescription}
                </p>
              )}
              <p className="truncate font-mono text-[10px] text-text-muted">
                {displayHost}
              </p>
            </div>
          </div>

          <Separator />

          {/* Quick copy & native share actions */}
          <div className="space-y-1.5 p-3">
            <button
              type="button"
              onClick={(e) => void handleCopyLink(e)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-subtle cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                {copiedMode === 'link' ? (
                  <Check className="size-3.5 text-status-success" aria-hidden="true" />
                ) : (
                  <Link2 className="size-3.5 text-primary" aria-hidden="true" />
                )}
                <span>
                  {copiedMode === 'link'
                    ? isEn
                      ? 'Link copied'
                      : 'Đã sao chép liên kết'
                    : isEn
                      ? 'Copy link'
                      : 'Sao chép liên kết'}
                </span>
              </span>
              <span className="font-mono text-[10px] text-text-muted">URL</span>
            </button>

            <button
              type="button"
              onClick={(e) => void handleCopyPost('post', e)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-subtle cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                {copiedMode === 'post' ? (
                  <Check className="size-3.5 text-status-success" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5 text-text-secondary" aria-hidden="true" />
                )}
                <span>
                  {copiedMode === 'post'
                    ? isEn
                      ? 'Post caption copied'
                      : 'Đã sao chép bài đăng'
                    : isEn
                      ? 'Copy post caption'
                      : 'Sao chép nội dung bài đăng'}
                </span>
              </span>
            </button>

            {canNativeShare && (
              <button
                type="button"
                onClick={(e) => void handleNativeShare(e)}
                className="flex w-full items-center gap-2 rounded-lg border border-primary/35 bg-primary/10 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/15 cursor-pointer"
              >
                <Smartphone className="size-3.5" aria-hidden="true" />
                <span>
                  {isEn ? 'Share via device apps…' : 'Chia sẻ qua ứng dụng khác…'}
                </span>
              </button>
            )}
          </div>

          <Separator />

          {/* Social platforms grid */}
          <div className="p-3 pt-2.5 space-y-2">
            <p className="text-[11px] font-medium text-text-muted">
              {isEn
                ? 'Compose & share on platforms'
                : 'Viết bài & chia sẻ lên nền tảng'}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {platforms.map((platform) => {
                const Icon = PLATFORM_ICON_MAP[platform.id];
                return (
                  <a
                    key={platform.id}
                    href={platform.href}
                    target={platform.isMailto ? undefined : '_blank'}
                    rel={platform.isMailto ? undefined : 'noopener noreferrer'}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-border/80 bg-elevated px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-subtle hover:text-primary"
                  >
                    <Icon
                      className="size-3.5 shrink-0 text-text-secondary"
                      aria-hidden="true"
                    />
                    <span className="truncate">{platform.label}</span>
                  </a>
                );
              })}

              <button
                type="button"
                onClick={(e) => void handleCopyPost('zalo', e)}
                className="flex items-center gap-2 rounded-lg border border-border/80 bg-elevated px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-subtle hover:text-primary cursor-pointer"
              >
                {copiedMode === 'zalo' ? (
                  <Check
                    className="size-3.5 shrink-0 text-status-success"
                    aria-hidden="true"
                  />
                ) : (
                  <MessageCircle
                    className="size-3.5 shrink-0 text-text-secondary"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">
                  {copiedMode === 'zalo' ? 'Zalo ✓' : 'Zalo'}
                </span>
              </button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
