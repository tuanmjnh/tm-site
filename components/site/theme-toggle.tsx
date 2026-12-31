'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { useLocale } from '@/components/i18n/locale-provider';

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const themeOptions = [
    { value: 'light', label: isEn ? 'Light' : 'Sáng', icon: Sun },
    { value: 'dark', label: isEn ? 'Dark' : 'Tối', icon: Moon },
    {
      value: 'system',
      label: isEn ? 'System' : 'Theo hệ thống',
      icon: Monitor,
    },
  ] as const;

  const ActiveIcon = !mounted
    ? Sun
    : resolvedTheme === 'dark'
      ? Moon
      : Sun;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={
            isEn
              ? 'Switch theme Light / Dark / System'
              : 'Chuyển đổi giao diện Sáng / Tối / Hệ thống'
          }
          className="text-text-secondary hover:text-foreground"
        >
          <ActiveIcon className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {themeOptions.map((option) => {
          const Icon = option.icon;
          const isSelected = mounted && theme === option.value;
          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => setTheme(option.value)}
              className="justify-between"
            >
              <span className="flex items-center gap-2">
                <Icon className="size-3.5 text-text-muted" aria-hidden="true" />
                <span>{option.label}</span>
              </span>
              {isSelected && (
                <Check className="size-3.5 text-primary" aria-hidden="true" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
