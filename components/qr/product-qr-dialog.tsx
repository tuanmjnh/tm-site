'use client';

import * as React from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useLocale } from '@/components/i18n/locale-provider';

export function ProductQrDialog({
  sku,
  slug,
  productName,
}: {
  sku?: string;
  slug: string;
  productName: string;
}) {
  const { dict } = useLocale();
  const [open, setOpen] = React.useState(false);
  const [qrDataUrl, setQrDataUrl] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    const payload = sku || `${window.location.origin}/products/${slug}`;
    QRCode.toDataURL(payload, { width: 260, margin: 2 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, sku, slug]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <QrCode className="size-4" aria-hidden="true" />
          <span>{dict.product.productQr}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xs text-center">
        <DialogHeader>
          <DialogTitle className="text-base">{productName}</DialogTitle>
          <DialogDescription className="font-mono text-xs">
            {sku ?? slug}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          {qrDataUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`${productName} QR Code`}
              width={220}
              height={220}
              className="rounded-xl border border-border bg-white p-2"
            />
          )}

          {qrDataUrl && (
            <Button asChild variant="outline" size="sm" className="w-full">
              <a href={qrDataUrl} download={`tm-qr-${sku ?? slug}.png`}>
                <Download className="size-4" aria-hidden="true" />
                <span>{dict.product.downloadQr}</span>
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
