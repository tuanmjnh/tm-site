import type { Metadata } from 'next';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Tài khoản khách hàng',
  description: 'Khu vực tài khoản khách hàng — chờ phê duyệt quyết định kiến trúc D3.',
  robots: { index: false, follow: false },
};

export default function AccountGatedPage() {
  return (
    <SiteContainer className="py-12 sm:py-16">
      <Breadcrumbs
        items={[
          { label: 'Trang chủ', href: '/' },
          { label: 'Tài khoản', href: '/account' },
        ]}
      />

      <div className="tm-bento-surface mx-auto max-w-2xl rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex size-11 items-center justify-center rounded-lg bg-subtle text-text-secondary">
          <Lock className="size-5" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-text-muted">
            Trạng thái triển khai · Cổng D3
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Tính năng tài khoản khách hàng đang chờ hoàn tất hợp đồng xác thực
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Theo đặc tả kiến trúc TM-Site, hệ thống không tạo cơ sở dữ liệu mật
            khẩu độc lập và không tự suy diễn giao thức phiên đăng nhập trước khi
            quyết định định danh khách hàng (D3) và hợp đồng API A3/A4 phía
            TM-Admin được chốt chính thức.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild>
            <Link href="/products">Tiếp tục duyệt sản phẩm</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/contact">Liên hệ hỗ trợ</Link>
          </Button>
        </div>
      </div>
    </SiteContainer>
  );
}
