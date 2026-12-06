'use client';

import * as React from 'react';
import Link from 'next/link';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { PublicProductCardDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCart, VALID_PROMO_CODE } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatPrice } from '@/lib/i18n/formatters';

interface SampleQrItem {
  code: string;
  titleVi: string;
  titleEn: string;
  kind: 'product' | 'voucher';
}

const SAMPLE_QR_ITEMS: SampleQrItem[] = [
  {
    code: 'TM-LM-01',
    titleVi: 'Đèn bàn Lumen Bar 01 (SKU: TM-LM-01)',
    titleEn: 'Lumen Bar 01 Task Lamp (SKU: TM-LM-01)',
    kind: 'product',
  },
  {
    code: 'TM-WS-02',
    titleVi: 'Kệ màn hình Monolith Deck (SKU: TM-WS-02)',
    titleEn: 'Monolith Deck Monitor Riser (SKU: TM-WS-02)',
    kind: 'product',
  },
  {
    code: 'TM-AC-03',
    titleVi: 'Tấm tiêu âm Atelier Panel (SKU: TM-AC-03)',
    titleEn: 'Atelier Acoustic Panel (SKU: TM-AC-03)',
    kind: 'product',
  },
  {
    code: VALID_PROMO_CODE,
    titleVi: 'Mã giảm giá 10% (TMSTUDIO10)',
    titleEn: '10% Store Voucher (TMSTUDIO10)',
    kind: 'voucher',
  },
];

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function QrScannerClient() {
  const { locale, dict } = useLocale();
  const { addItem, applyPromo, setDrawerOpen } = useCart();

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = React.useState(false);
  const [facingMode, setFacingMode] = React.useState<'environment' | 'user'>(
    'environment'
  );
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [decodingImage, setDecodingImage] = React.useState(false);
  const [imageError, setImageError] = React.useState<string | null>(null);
  const [manualInput, setManualInput] = React.useState('');

  const [decodedText, setDecodedText] = React.useState<string | null>(null);
  const [matchedProduct, setMatchedProduct] =
    React.useState<PublicProductCardDTO | null>(null);
  const [lookingUp, setLookingUp] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [sampleQrUrls, setSampleQrUrls] = React.useState<Record<string, string>>(
    {}
  );

  // Pre-render real scannable sample QR codes via qrcode
  React.useEffect(() => {
    let active = true;
    Promise.all(
      SAMPLE_QR_ITEMS.map(async (item) => {
        const dataUrl = await QRCode.toDataURL(item.code, {
          width: 180,
          margin: 1,
        });
        return [item.code, dataUrl] as const;
      })
    )
      .then((entries) => {
        if (!active) return;
        setSampleQrUrls(Object.fromEntries(entries));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const stopCamera = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleDecodedPayload = React.useCallback(
    async (raw: string) => {
      const cleaned = raw.trim();
      if (!cleaned) return;
      stopCamera();
      setDecodedText(cleaned);
      setMatchedProduct(null);
      setLookingUp(true);

      // Extract slug or SKU query token if it's a product URL
      let searchToken = cleaned;
      const slugMatch = cleaned.match(/\/products\/([a-z0-9-]+)/i);
      if (slugMatch?.[1]) {
        searchToken = slugMatch[1];
      }

      try {
        const res = await fetch(
          `/api/v1/public/search?q=${encodeURIComponent(
            searchToken
          )}&limit=3&locale=${locale}`
        );
        if (res.ok) {
          const json = await res.json();
          const first = Array.isArray(json.items) ? json.items[0] : null;
          if (first) {
            setMatchedProduct(first as PublicProductCardDTO);
          }
        }
      } catch {
        // Non-blocking lookup error
      } finally {
        setLookingUp(false);
      }
    },
    [locale, stopCamera]
  );

  const startCamera = React.useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(dict.qr.cameraUnavailable);
        return;
      }

      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        // Optional native BarcodeDetector (supports QR + EAN-13 barcodes)
        type BarcodeDetectorCtor = new (opts: { formats: string[] }) => {
          detect: (
            src: HTMLVideoElement
          ) => Promise<Array<{ rawValue: string }>>;
        };
        const Detector = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
        ).BarcodeDetector;
        const detector = Detector
          ? new Detector({ formats: ['qr_code', 'ean_13', 'code_128'] })
          : null;

        let lastFrameAt = 0;
        const tick = async (timestamp: number) => {
          if (!streamRef.current || !videoRef.current) return;
          if (timestamp - lastFrameAt > 180) {
            lastFrameAt = timestamp;
            const video = videoRef.current;
            if (video.readyState >= 2 && video.videoWidth > 0) {
              if (detector) {
                try {
                  const codes = await detector.detect(video);
                  if (codes[0]?.rawValue) {
                    void handleDecodedPayload(codes[0].rawValue);
                    return;
                  }
                } catch {
                  // Fall through to jsQR
                }
              }

              const canvas = canvasRef.current;
              if (canvas) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const ctx = canvas.getContext('2d', {
                  willReadFrequently: true,
                });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                  const imageData = ctx.getImageData(
                    0,
                    0,
                    canvas.width,
                    canvas.height
                  );
                  const found = jsQR(
                    imageData.data,
                    imageData.width,
                    imageData.height,
                    { inversionAttempts: 'dontInvert' }
                  );
                  if (found?.data) {
                    void handleDecodedPayload(found.data);
                    return;
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame((t) => {
            void tick(t);
          });
        };

        rafRef.current = requestAnimationFrame((t) => {
          void tick(t);
        });
      } catch (err) {
        const name = (err as { name?: string })?.name ?? '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(dict.qr.cameraDenied);
        } else {
          setCameraError(dict.qr.cameraUnavailable);
        }
        setCameraActive(false);
      }
    },
    [
      facingMode,
      stopCamera,
      dict.qr.cameraDenied,
      dict.qr.cameraUnavailable,
      handleDecodedPayload,
    ]
  );

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    setDecodingImage(true);

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(imageData.data, imageData.width, imageData.height);
      if (found?.data) {
        await handleDecodedPayload(found.data);
      } else {
        setImageError(dict.qr.noQrFound);
      }
    } catch {
      setImageError(dict.qr.noQrFound);
    } finally {
      setDecodingImage(false);
      e.target.value = '';
    }
  }

  function handleSwitchCamera() {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  }

  function handleCopyDecoded() {
    if (!decodedText) return;
    navigator.clipboard
      .writeText(decodedText)
      .then(() => {
        setCopied(true);
        toast.success(dict.qr.copied);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => undefined);
  }

  const isVoucher =
    decodedText?.trim().toUpperCase() === VALID_PROMO_CODE;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Scanner controls */}
      <div className="space-y-6 lg:col-span-7">
        <Tabs defaultValue="camera" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="camera" className="gap-1.5">
              <Camera className="size-3.5" aria-hidden="true" />
              <span className="truncate">{dict.qr.cameraTab}</span>
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-1.5">
              <Upload className="size-3.5" aria-hidden="true" />
              <span className="truncate">{dict.qr.uploadTab}</span>
            </TabsTrigger>
            <TabsTrigger value="demo" className="gap-1.5">
              <QrCode className="size-3.5" aria-hidden="true" />
              <span className="truncate">{dict.qr.demoTab}</span>
            </TabsTrigger>
          </TabsList>

          {/* Live Camera Tab */}
          <TabsContent value="camera" className="tm-bento-surface p-5 space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-subtle sm:aspect-[16/10]">
              <video
                ref={videoRef}
                playsInline
                muted
                className={
                  cameraActive
                    ? 'h-full w-full object-cover'
                    : 'hidden'
                }
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraActive ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative size-48 rounded-2xl border-2 border-primary/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)] sm:size-56">
                    <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/70 px-2.5 py-1 text-[11px] text-white">
                      {dict.qr.cameraHint}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="flex size-14 items-center justify-center rounded-xl bg-elevated border border-border text-text-muted">
                    <QrCode className="size-7" aria-hidden="true" />
                  </div>
                  <p className="max-w-sm text-xs leading-relaxed text-text-secondary">
                    {cameraError ?? dict.qr.cameraHint}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {cameraActive ? (
                <>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={stopCamera}
                  >
                    <CameraOff className="size-4" aria-hidden="true" />
                    <span>{dict.qr.stopCamera}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSwitchCamera}
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    <span>{dict.qr.switchCamera}</span>
                  </Button>
                </>
              ) : (
                <Button type="button" onClick={() => void startCamera()}>
                  <Camera className="size-4" aria-hidden="true" />
                  <span>{dict.qr.startCamera}</span>
                </Button>
              )}
            </div>
          </TabsContent>

          {/* Upload QR Image Tab */}
          <TabsContent value="upload" className="tm-bento-surface p-6 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[var(--border-strong)] bg-subtle/40 p-8 text-center">
              <Upload className="size-7 text-text-muted" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                {dict.qr.uploadDrop}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={decodingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                {decodingImage ? dict.qr.decoding : dict.qr.uploadBtn}
              </Button>
              {imageError && (
                <p className="text-xs text-status-danger">{imageError}</p>
              )}
            </div>
          </TabsContent>

          {/* Sample Real QR Codes Tab */}
          <TabsContent value="demo" className="tm-bento-surface p-5 space-y-4">
            <p className="text-xs leading-relaxed text-text-secondary">
              {dict.qr.demoDesc}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {SAMPLE_QR_ITEMS.map((item) => {
                const url = sampleQrUrls[item.code];
                return (
                  <div
                    key={item.code}
                    className="flex items-center gap-3.5 rounded-lg border border-border bg-elevated p-3"
                  >
                    {url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={item.code}
                        width={72}
                        height={72}
                        className="size-18 shrink-0 rounded border border-border bg-white p-1"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-xs font-medium leading-snug text-foreground line-clamp-2">
                        {locale === 'en' ? item.titleEn : item.titleVi}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleDecodedPayload(item.code)}
                        >
                          {dict.qr.simulateScan}
                        </Button>
                        {url && (
                          <a
                            href={url}
                            download={`qr-${item.code}.png`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-xs text-text-secondary hover:text-foreground"
                          >
                            <Download className="size-3" aria-hidden="true" />
                            <span>PNG</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>

        {/* Manual SKU / Barcode fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualInput.trim()) {
              void handleDecodedPayload(manualInput);
            }
          }}
          className="tm-bento-surface flex gap-2 p-3"
        >
          <Input
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder={dict.qr.manualInputPlaceholder}
            className="border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <Button type="submit" variant="secondary" size="sm">
            <Search className="size-4" aria-hidden="true" />
            <span>{dict.qr.lookupBtn}</span>
          </Button>
        </form>
      </div>

      {/* Decoded Result Panel */}
      <aside className="lg:col-span-5">
        <div className="tm-bento-surface p-6 space-y-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground">
              {dict.qr.scanResult}
            </h2>
            {decodedText && (
              <button
                type="button"
                onClick={() => {
                  setDecodedText(null);
                  setMatchedProduct(null);
                }}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                {dict.qr.scanAgain}
              </button>
            )}
          </div>

          {!decodedText ? (
            <div className="rounded-lg border border-border bg-subtle/50 p-6 text-center space-y-2">
              <QrCode
                className="mx-auto size-8 text-text-muted"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-text-secondary">
                {dict.qr.subtitle}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-subtle px-3.5 py-2.5">
                <code className="truncate font-mono text-xs text-foreground">
                  {decodedText}
                </code>
                <button
                  type="button"
                  onClick={handleCopyDecoded}
                  aria-label={dict.qr.copyText}
                  className="shrink-0 rounded p-1 text-text-muted hover:text-foreground cursor-pointer"
                >
                  {copied ? (
                    <Check
                      className="size-3.5 text-status-success"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {lookingUp && (
                <p className="text-xs text-text-muted">{dict.common.loading}</p>
              )}

              {/* Matched Product Card */}
              {matchedProduct && (
                <div className="rounded-xl border border-border bg-elevated p-4 space-y-3">
                  <p className="text-xs font-medium text-status-success">
                    {dict.qr.matchedProduct}
                  </p>
                  <div className="space-y-1">
                    <p className="text-xs text-text-muted">
                      {matchedProduct.category.name}
                      {matchedProduct.sku ? ` · ${matchedProduct.sku}` : ''}
                    </p>
                    <h3 className="text-base font-semibold text-foreground">
                      {matchedProduct.name}
                    </h3>
                    {matchedProduct.price && (
                      <p className="font-mono text-base font-semibold text-foreground tm-tabular">
                        {formatPrice(
                          matchedProduct.price.amount,
                          matchedProduct.price.currency,
                          locale
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {matchedProduct.price && matchedProduct.price.amount > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          void addItem(
                            {
                              productId: matchedProduct.id,
                              slug: matchedProduct.slug,
                              sku: matchedProduct.sku ?? '',
                              name: matchedProduct.name,
                              variantLabel: '',
                              unitPrice: matchedProduct.price!.amount,
                              thumbnailUrl: matchedProduct.thumbnail.url ?? '',
                              categoryName: matchedProduct.category.name,
                            },
                            1,
                            { openDrawer: true }
                          )
                        }
                      >
                        <ShoppingBag className="size-3.5" aria-hidden="true" />
                        <span>{dict.qr.addMatchedToCart}</span>
                      </Button>
                    )}
                    <Button asChild variant="outline" size="sm" className="flex-1">
                      <Link href={matchedProduct.canonicalPath}>
                        <span>{dict.qr.viewProduct}</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}

              {/* Voucher match */}
              {isVoucher && (
                <div className="rounded-xl border border-border bg-elevated p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Tag className="size-4 text-primary" aria-hidden="true" />
                    <span>{VALID_PROMO_CODE} (-10%)</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      applyPromo(VALID_PROMO_CODE);
                      setDrawerOpen(true);
                    }}
                  >
                    {dict.qr.applyVoucher}
                  </Button>
                </div>
              )}

              {/* Safe URL match */}
              {!matchedProduct &&
                !isVoucher &&
                isSafeExternalUrl(decodedText) && (
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <a
                      href={decodedText}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                      <span>{dict.qr.openSafeLink}</span>
                    </a>
                  </Button>
                )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
