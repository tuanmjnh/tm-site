import Link from 'next/link';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { SiteContainer } from '@/components/site/site-container';
import { Button } from '@/components/ui/button';

export default async function NotFound() {
  const locale = await getServerLocale();
  const isEn = locale === 'en';

  return (
    <SiteContainer className="py-20 sm:py-28">
      <div className="tm-bento-surface mx-auto max-w-xl rounded-xl px-6 py-14 text-center space-y-4">
        <p className="font-mono text-xs text-text-muted">404</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {isEn
            ? 'Page not found or no longer published'
            : 'Không tìm thấy trang hoặc nội dung đã ngừng xuất bản'}
        </h1>
        <p className="text-sm leading-relaxed text-text-secondary">
          {isEn
            ? 'The link you followed does not exist in our public catalog. You can return home or browse all available products.'
            : 'Đường dẫn bạn truy cập không tồn tại trong danh mục công khai hiện tại. Bạn có thể quay về trang chủ hoặc duyệt toàn bộ sản phẩm.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild>
            <Link href="/">{isEn ? 'Back to home' : 'Về trang chủ'}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/products">
              {isEn ? 'Browse products' : 'Xem danh mục sản phẩm'}
            </Link>
          </Button>
        </div>
      </div>
    </SiteContainer>
  );
}
