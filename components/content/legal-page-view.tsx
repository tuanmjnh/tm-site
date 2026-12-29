import Link from 'next/link';
import { ExternalLink, FileText, ShieldCheck } from 'lucide-react';
import {
  formatLegalUpdatedDate,
  loadLegalPage,
  type LegalPageKind,
} from '@/server/loaders/legal-pages';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { RichContentRenderer } from '@/components/content/rich-content-renderer';

function MinimalLegalFallback({
  kind,
  locale,
  brandName,
  contactEmail,
}: {
  kind: LegalPageKind;
  locale: 'vi' | 'en';
  brandName: string;
  contactEmail: string | null;
}) {
  const isEn = locale === 'en';
  const subjectName = brandName || (isEn ? 'our service' : 'website này');

  if (kind === 'privacy') {
    return isEn ? (
      <div className="space-y-6 text-sm leading-7 text-text-secondary">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            1. Information We Collect
          </h2>
          <p>
            When you sign in with Google (OAuth 2.0 / OpenID Connect),{' '}
            {subjectName} requests only basic identity scopes (
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
              openid email profile
            </code>
            ): display name, verified email address, and profile picture. We do
            not access Gmail, Drive, Contacts, or other private Google data.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            2. How We Use Information
          </h2>
          <p>
            Information is used solely to authenticate your account, maintain a
            secure session cookie, manage orders you submit, and provide
            customer support. We do not sell Google user data or use it for
            advertising.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            3. Data Deletion & Revoking Access
          </h2>
          <p>
            You may revoke Google Sign-In access at any time in{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary underline underline-offset-4"
            >
              <span>Google Account Permissions</span>
              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
            </a>
            . To request deletion of your account data, please{' '}
            {contactEmail ? (
              <>
                email{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-primary underline underline-offset-4"
                >
                  {contactEmail}
                </a>{' '}
                or visit our{' '}
              </>
            ) : (
              'visit our '
            )}
            <Link
              href="/contact"
              className="text-primary underline underline-offset-4"
            >
              Contact page
            </Link>
            .
          </p>
        </section>
      </div>
    ) : (
      <div className="space-y-6 text-sm leading-7 text-text-secondary">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            1. Dữ liệu chúng tôi thu thập
          </h2>
          <p>
            Khi đăng nhập bằng Google (OAuth 2.0 / OpenID Connect),{' '}
            {subjectName} chỉ yêu cầu các quyền cơ bản tối thiểu (
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
              openid email profile
            </code>
            ): họ tên hiển thị, email đã xác minh và ảnh đại diện. Chúng tôi
            không truy cập Gmail, Drive, danh bạ hay dữ liệu riêng tư khác của
            Google.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            2. Mục đích sử dụng dữ liệu
          </h2>
          <p>
            Dữ liệu chỉ được sử dụng để xác thực tài khoản, duy trì phiên đăng
            nhập an toàn, xử lý đơn hàng và hỗ trợ khách hàng. Chúng tôi không
            bán dữ liệu người dùng và không sử dụng cho mục đích quảng cáo.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            3. Xóa dữ liệu & thu hồi quyền Google
          </h2>
          <p>
            Bạn có thể thu hồi quyền truy cập trực tiếp tại{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary underline underline-offset-4"
            >
              <span>Quyền tài khoản Google</span>
              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
            </a>
            . Để yêu cầu xóa dữ liệu tài khoản, vui lòng{' '}
            {contactEmail ? (
              <>
                gửi email tới{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-primary underline underline-offset-4"
                >
                  {contactEmail}
                </a>{' '}
                hoặc liên hệ qua{' '}
              </>
            ) : (
              'liên hệ qua '
            )}
            <Link
              href="/contact"
              className="text-primary underline underline-offset-4"
            >
              trang Liên hệ
            </Link>
            .
          </p>
        </section>
      </div>
    );
  }

  return isEn ? (
    <div className="space-y-6 text-sm leading-7 text-text-secondary">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">
          1. Use of Service & Accounts
        </h2>
        <p>
          By accessing {subjectName}, you agree to provide accurate contact and
          shipping information and to safeguard any account (including Google
          Sign-In) used to access your orders.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">
          2. Orders & Availability
        </h2>
        <p>
          Product pricing, specifications, and stock availability may be updated
          as needed. Orders take effect once confirmed by the store.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">3. Contact</h2>
        <p>
          For questions regarding these terms, please{' '}
          {contactEmail ? (
            <>
              email{' '}
              <a
                href={`mailto:${contactEmail}`}
                className="text-primary underline underline-offset-4"
              >
                {contactEmail}
              </a>{' '}
              or visit our{' '}
            </>
          ) : (
            'visit our '
          )}
          <Link
            href="/contact"
            className="text-primary underline underline-offset-4"
          >
            Contact page
          </Link>
          .
        </p>
      </section>
    </div>
  ) : (
    <div className="space-y-6 text-sm leading-7 text-text-secondary">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">
          1. Sử dụng dịch vụ & tài khoản
        </h2>
        <p>
          Khi truy cập và sử dụng {subjectName}, bạn đồng ý cung cấp thông tin
          liên hệ, giao hàng chính xác và tự bảo mật tài khoản (bao gồm đăng
          nhập bằng Google) dùng để tra cứu đơn hàng.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">
          2. Đơn hàng & thông tin sản phẩm
        </h2>
        <p>
          Giá bán, thông số kỹ thuật và tình trạng tồn kho có thể được cập nhật
          tùy thời điểm. Đơn hàng chỉ có hiệu lực sau khi được cửa hàng xác
          nhận.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">3. Liên hệ</h2>
        <p>
          Mọi thắc mắc liên quan đến điều khoản sử dụng, vui lòng{' '}
          {contactEmail ? (
            <>
              gửi email tới{' '}
              <a
                href={`mailto:${contactEmail}`}
                className="text-primary underline underline-offset-4"
              >
                {contactEmail}
              </a>{' '}
              hoặc liên hệ qua{' '}
            </>
          ) : (
            'liên hệ qua '
          )}
          <Link
            href="/contact"
            className="text-primary underline underline-offset-4"
          >
            trang Liên hệ
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

export async function LegalPageView({
  kind,
  currentPath,
}: {
  kind: LegalPageKind;
  currentPath: string;
}) {
  const page = await loadLegalPage(kind);
  const isEn = page.locale === 'en';
  const Icon = kind === 'privacy' ? ShieldCheck : FileText;
  const formattedUpdated = formatLegalUpdatedDate(page.updatedAt, page.locale);
  const siblingHref = kind === 'privacy' ? '/terms' : '/privacy';
  const siblingLabel =
    kind === 'privacy'
      ? isEn
        ? 'Terms of Service'
        : 'Điều khoản sử dụng'
      : isEn
        ? 'Privacy Policy'
        : 'Chính sách bảo mật';

  return (
    <SiteContainer className="py-10 sm:py-14">
      <article className="mx-auto max-w-3xl space-y-8">
        <Breadcrumbs
          items={[
            { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
            { label: page.title, href: currentPath },
          ]}
        />

        <header className="space-y-3 border-b border-border pb-6">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-primary">
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Legal' : 'Pháp lý'}</span>
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {page.title}
          </h1>
          {formattedUpdated && (
            <p className="text-xs text-text-muted">
              {isEn ? 'Last updated:' : 'Cập nhật lần cuối:'}{' '}
              <time dateTime={page.updatedAt ?? undefined}>
                {formattedUpdated}
              </time>
            </p>
          )}
        </header>

        {page.source === 'api' ? (
          <RichContentRenderer
            html={page.bodyHtml}
            className="prose-headings:text-foreground prose-strong:text-foreground prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:text-xs prose-code:text-foreground prose-hr:border-border"
          />
        ) : (
          <MinimalLegalFallback
            kind={kind}
            locale={page.locale}
            brandName={page.fallbackBrandName}
            contactEmail={page.fallbackContactEmail}
          />
        )}

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-sm text-text-muted">
          <Link
            href={siblingHref}
            className="underline underline-offset-4 transition-colors hover:text-foreground"
          >
            {siblingLabel} →
          </Link>
          <Link
            href="/contact"
            className="underline underline-offset-4 transition-colors hover:text-foreground"
          >
            {isEn ? 'Contact support' : 'Liên hệ hỗ trợ'} →
          </Link>
        </footer>
      </article>
    </SiteContainer>
  );
}
