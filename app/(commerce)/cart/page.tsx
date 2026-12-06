import type { Metadata } from 'next';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Giỏ hàng & Thanh toán',
  description: 'Khu vực thương mại — chờ phê duyệt hợp đồng thẩm quyền thương mại D5.',
  robots: { index: false, follow: false },
};

export default function CartGatedPage() {
  return (
    <SiteContainer className="py-12 sm:py-16">
      <Breadcrumbs
        items={[
          { label: 'Trang chủ', href: '/' },
          { label: 'Giỏ hàng', href: '/cart' },
        ]}
      />

      <div className="tm-bento-surface mx-auto max-w-2xl rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex size-11 items-center justify-center rounded-lg bg-subtle text-text-secondary">
          <ShoppingBag className="size-5" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-text-muted">
            Trạng thái triển khai · Cổng D5
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Đặt hàng trực tuyến đang chờ hợp đồng thương mại chính thức từ TM-Admin
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Để đảm bảo độ chính xác tuyệt đối về giá bán, tồn kho, phí vận
            chuyển và khuyến mãi, TM-Site không tự xác nhận đơn hàng từ dữ liệu
            trình duyệt. Trong thời gian chờ hoàn thiện API thương mại (D5 / A4),
            bạn có thể gửi yêu cầu báo giá trực tiếp cho đội ngũ tư vấn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild>
            <Link href="/contact">Gửi yêu cầu báo giá</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/products">Quay lại danh mục</Link>
          </Button>
        </div>
      </div>
    </SiteContainer>
  );
}
