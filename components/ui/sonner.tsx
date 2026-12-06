'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  const { theme = 'system' } = useTheme();
  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      toastOptions={{
        classNames: {
          toast:
            'border border-border bg-[var(--surface-popover)] text-foreground shadow-md rounded-xl',
          description: 'text-text-secondary',
        },
      }}
      {...props}
    />
  );
}
