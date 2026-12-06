'use client';

import { SiteContainer } from '@/components/site/site-container';
import { ErrorState } from '@/components/site/states';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <SiteContainer className="py-16 sm:py-24">
      <ErrorState
        title="Không thể kết nối dữ liệu cửa hàng"
        description="Hệ thống TM-Admin tạm thời không phản hồi hoặc chưa được cấu hình. Vui lòng thử tải lại trang."
        onRetry={reset}
      />
    </SiteContainer>
  );
}
