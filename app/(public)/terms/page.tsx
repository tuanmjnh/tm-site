import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Điều khoản sử dụng / Terms of Service',
  description:
    'Các điều khoản và điều kiện sử dụng website bán hàng và tài khoản khách hàng.',
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="space-y-8">
        <header className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pháp lý · Legal
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Điều khoản sử dụng (Terms of Service)
          </h1>
          <p className="text-sm text-muted-foreground">
            Cập nhật lần cuối: 2026-12-27
          </p>
        </header>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            1. Tài khoản khách hàng
          </h2>
          <p>
            Khi đăng nhập bằng Google, bạn chịu trách nhiệm bảo mật tài khoản
            Google của mình và đảm bảo thông tin giao hàng cung cấp trên website
            là chính xác. Tài khoản khách hàng chỉ sử dụng cho mục đích mua sắm
            và tra cứu đơn hàng cá nhân.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            2. Đơn hàng & giá bán
          </h2>
          <p>
            Giá sản phẩm, tình trạng tồn kho và chương trình khuyến mãi có thể
            được cập nhật mà không cần báo trước. Đơn hàng chỉ có hiệu lực sau
            khi được hệ thống xác nhận.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            3. Tạm khóa hoặc chấm dứt tài khoản
          </h2>
          <p>
            Quản trị viên có quyền tạm khóa tài khoản khách hàng nếu phát hiện
            hành vi gian lận, lạm dụng hệ thống hoặc vi phạm điều khoản sử dụng.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            4. Liên hệ hỗ trợ
          </h2>
          <p>
            Mọi thắc mắc về điều khoản sử dụng hoặc đơn hàng, vui lòng liên hệ
            với chúng tôi qua trang{' '}
            <Link href="/contact" className="underline underline-offset-4 hover:text-primary">
              Liên hệ
            </Link>
            .
          </p>
        </section>

        <footer className="border-t border-border pt-6 text-sm text-muted-foreground">
          <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
            Xem Chính sách bảo mật →
          </Link>
        </footer>
      </div>
    </main>
  );
}
