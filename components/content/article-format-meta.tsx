'use client';

import {
  BookOpen,
  ExternalLink,
  Film,
  Headphones,
  Image as ImageIcon,
  ListChecks,
  Quote,
} from 'lucide-react';
import type { ArticleFormat } from '@/lib/api/schemas';
import type { useLocale } from '@/components/i18n/locale-provider';

export function getFormatLabel(
  format: ArticleFormat,
  dict: ReturnType<typeof useLocale>['dict']
): string {
  switch (format) {
    case 'gallery':
      return dict.articles.formatGallery;
    case 'video':
      return dict.articles.formatVideo;
    case 'audio':
      return dict.articles.formatAudio;
    case 'guide':
      return dict.articles.formatGuide;
    case 'quote':
      return dict.articles.formatQuote;
    case 'link':
      return dict.articles.formatLink;
    default:
      return dict.articles.formatStandard;
  }
}

export function FormatIcon({ format }: { format: ArticleFormat }) {
  switch (format) {
    case 'gallery':
      return <ImageIcon className="size-3.5" aria-hidden="true" />;
    case 'video':
      return <Film className="size-3.5" aria-hidden="true" />;
    case 'audio':
      return <Headphones className="size-3.5" aria-hidden="true" />;
    case 'guide':
      return <ListChecks className="size-3.5" aria-hidden="true" />;
    case 'quote':
      return <Quote className="size-3.5" aria-hidden="true" />;
    case 'link':
      return <ExternalLink className="size-3.5" aria-hidden="true" />;
    default:
      return <BookOpen className="size-3.5" aria-hidden="true" />;
  }
}
