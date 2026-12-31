'use client';

import * as React from 'react';
import { SiteContainer } from '@/components/site/site-container';
import { ErrorState } from '@/components/site/states';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isEn =
    typeof document !== 'undefined' &&
    (document.documentElement.lang === 'en' ||
      document.cookie.includes('NEXT_LOCALE=en'));

  return (
    <SiteContainer className="py-16 sm:py-24">
      <ErrorState
        title={
          isEn
            ? 'Unable to connect to store data'
            : 'Không thể kết nối dữ liệu cửa hàng'
        }
        description={
          isEn
            ? 'TM-Admin is temporarily unreachable or not yet configured. Please try reloading the page.'
            : 'Hệ thống TM-Admin tạm thời không phản hồi hoặc chưa được cấu hình. Vui lòng thử tải lại trang.'
        }
        retryLabel={isEn ? 'Try again' : 'Thử lại'}
        homeLabel={isEn ? 'Back to home' : 'Về trang chủ'}
        onRetry={reset}
      />
    </SiteContainer>
  );
}
