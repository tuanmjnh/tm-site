import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getServerEnv } from '@/lib/config/env';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { loadBootstrap } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { PageHeading } from '@/components/site/page-heading';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { appUrl } = getServerEnv();
  try {
    const { data: bootstrap } = await loadBootstrap();
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      title: 'Giới thiệu',
      description: `Tìm hiểu về ${bootstrap.brand.name}, nguyên lý thiết kế và kiến trúc đồng bộ dữ liệu công khai với TM-Admin.`,
      canonicalPath: '/about',
    });
  } catch {
    return { title: 'Giới thiệu' };
  }
}

export default async function AboutPage() {
  const { data: bootstrap } = await loadBootstrap();

  return (
    <SiteContainer className="py-10 sm:py-12 space-y-12">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Trang chủ', href: '/' },
            { label: 'Giới thiệu', href: '/about' },
          ]}
        />

        <PageHeading
          eyebrow="Về chúng tôi"
          title={bootstrap.brand.name}
          description={bootstrap.brand.description}
        />
      </div>

      {/* Bento architectural overview */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        <div className="tm-bento-surface rounded-xl p-6 sm:p-7 space-y-3 md:col-span-7">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Ranh giới hệ thống rõ ràng với TM-Admin
          </h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            TM-Site là ứng dụng storefront Next.js triển khai độc lập, tập trung
            vào trải nghiệm khách hàng, tốc độ hiển thị SSR, tối ưu SEO kỹ thuật
            và tính nhất quán giao diện Sáng / Tối.
          </p>
          <p className="text-sm leading-relaxed text-text-secondary">
            Toàn bộ dữ liệu sản phẩm, chính sách giá, tình trạng tồn kho và nội
            dung xuất bản thuộc quyền sở hữu của TM-Admin. TM-Site chỉ tiêu thụ
            hợp đồng DTO công khai đã kiểm định qua Zod tại lớp BFF máy chủ —
            không kết nối trực tiếp cơ sở dữ liệu và không lưu trữ thông tin xác
            thực nội bộ ở phía trình duyệt.
          </p>
        </div>

        <div className="tm-bento-surface rounded-xl p-6 sm:p-7 space-y-4 md:col-span-5">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Thông tin công khai
          </h2>
          <dl className="divide-y divide-border text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-text-muted">Pháp nhân</dt>
              <dd className="text-right font-medium text-foreground">
                {bootstrap.brand.legalName ?? bootstrap.brand.name}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-text-muted">Email</dt>
              <dd className="text-right font-medium text-foreground">
                {bootstrap.contact.email}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-text-muted">Điện thoại</dt>
              <dd className="text-right font-mono font-medium text-foreground">
                {bootstrap.contact.phone}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-text-muted">Giờ hỗ trợ</dt>
              <dd className="text-right text-text-secondary">
                {bootstrap.contact.hours}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Principles row */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="tm-bento-surface rounded-xl p-6 space-y-2">
          <h3 className="text-base font-semibold text-foreground">
            01. Minh bạch hợp đồng dữ liệu
          </h3>
          <p className="text-sm leading-relaxed text-text-secondary">
            Chỉ hiển thị giá bán và tình trạng sẵn hàng khi DTO công khai cung
            cấp. Không tự suy diễn tồn kho hay tổng tiền thanh toán từ phía trình
            duyệt.
          </p>
        </div>
        <div className="tm-bento-surface rounded-xl p-6 space-y-2">
          <h3 className="text-base font-semibold text-foreground">
            02. Thiết kế ưu tiên khả năng đọc
          </h3>
          <p className="text-sm leading-relaxed text-text-secondary">
            Bố cục Bento mạch lạc, độ tương phản đạt chuẩn WCAG AA trên cả hai
            chế độ Sáng và Tối, tương thích bàn phím và thiết bị di động.
          </p>
        </div>
        <div className="tm-bento-surface rounded-xl p-6 space-y-2">
          <h3 className="text-base font-semibold text-foreground">
            03. Sẵn sàng mở rộng D3 &amp; D5
          </h3>
          <p className="text-sm leading-relaxed text-text-secondary">
            Tài khoản khách hàng và luồng giỏ hàng/thanh toán được tách ranh giới
            rõ ràng, chỉ kích hoạt khi hợp đồng xác thực và thương mại chính thức
            được phê duyệt.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button asChild>
          <Link href="/products">
            <span>Khám phá danh mục sản phẩm</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/contact">Liên hệ đội ngũ tư vấn</Link>
        </Button>
      </div>
    </SiteContainer>
  );
}
