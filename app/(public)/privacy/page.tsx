import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Chính sách bảo mật / Privacy Policy',
  description:
    'Thông tin về cách chúng tôi thu thập, sử dụng và bảo vệ dữ liệu cá nhân khi bạn truy cập cửa hàng và đăng nhập bằng Google.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="space-y-8">
        <header className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pháp lý · Legal
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Chính sách bảo mật (Privacy Policy)
          </h1>
          <p className="text-sm text-muted-foreground">
            Cập nhật lần cuối: 2026-12-27
          </p>
        </header>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            1. Dữ liệu chúng tôi thu thập
          </h2>
          <p>
            Khi bạn đăng nhập bằng tài khoản Google (OAuth 2.0 / OpenID Connect),
            chúng tôi chỉ yêu cầu các quyền tối thiểu gồm: họ tên hiển thị, địa
            chỉ email đã xác minh và ảnh đại diện (scopes:{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
              openid email profile
            </code>
            ). Chúng tôi không truy cập Gmail, Drive, danh bạ hay bất kỳ dữ liệu
            riêng tư nào khác của Google.
          </p>
          <p>
            Khi bạn đặt hàng hoặc cập nhật hồ sơ giao hàng, hệ thống lưu thêm số
            điện thoại và địa chỉ nhận hàng do chính bạn cung cấp.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            2. Mục đích sử dụng dữ liệu
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Xác thực tài khoản và duy trì phiên đăng nhập an toàn.</li>
            <li>Liên kết và hiển thị lịch sử đơn hàng của bạn trên cửa hàng.</li>
            <li>Hỗ trợ giao hàng, chăm sóc khách hàng và tích điểm thành viên.</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            3. Bảo mật & lưu trữ cookie
          </h2>
          <p>
            Phiên đăng nhập được lưu bằng cookie bảo mật{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
              HttpOnly
            </code>
            ,{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
              SameSite=Lax
            </code>{' '}
            và ký HMAC. Dữ liệu không được chia sẻ hoặc bán cho bên thứ ba ngoài
            phạm vi cần thiết để xử lý đơn hàng theo quy định pháp luật.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-6 text-foreground/90">
          <h2 className="text-lg font-semibold text-foreground">
            4. Quyền của bạn & liên hệ
          </h2>
          <p>
            Bạn có thể xem, chỉnh sửa thông tin giao hàng tại trang{' '}
            <Link href="/account" className="underline underline-offset-4 hover:text-primary">
              Tài khoản
            </Link>{' '}
            hoặc gửi yêu cầu xóa tài khoản / dữ liệu qua trang{' '}
            <Link href="/contact" className="underline underline-offset-4 hover:text-primary">
              Liên hệ
            </Link>
            .
          </p>
        </section>

        <footer className="border-t border-border pt-6 text-sm text-muted-foreground">
          <Link href="/terms" className="underline underline-offset-4 hover:text-foreground">
            Xem Điều khoản sử dụng →
          </Link>
        </footer>
      </div>
    </main>
  );
}
