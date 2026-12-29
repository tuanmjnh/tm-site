import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildProductJsonLd,
  resolveSmartSeoTitle,
} from '../lib/seo/metadata.ts';
import { resolveModel3dAssetUrl } from '../lib/media/validate-model3d-url.ts';

test('resolveSmartSeoTitle prevents duplicate brand suffixes when metaTitle already includes brand', () => {
  assert.equal(
    resolveSmartSeoTitle('Balo laptop chống nước Urban 24L', '%s — TM-Site', 'TM-Site'),
    'Balo laptop chống nước Urban 24L — TM-Site'
  );

  assert.equal(
    resolveSmartSeoTitle(
      'Balo laptop chống nước Urban 24L — Chính hãng | TM Admin',
      '%s — TM-Site',
      'TM-Site'
    ),
    'Balo laptop chống nước Urban 24L — Chính hãng | TM Admin'
  );

  assert.equal(
    resolveSmartSeoTitle(
      'Giới thiệu — TM Admin',
      '%s — TM-Site',
      'TM-Site'
    ),
    'Giới thiệu — TM Admin'
  );

  assert.equal(
    resolveSmartSeoTitle(
      'TM-Site — Thiết bị kiến trúc & không gian làm việc tinh gọn',
      '%s — TM-Site',
      'TM-Site'
    ),
    'TM-Site — Thiết bị kiến trúc & không gian làm việc tinh gọn'
  );

  assert.equal(
    resolveSmartSeoTitle(
      'Bàn làm việc gỗ sồi — TM-Site',
      '%s — TM-Site',
      'TM-Site'
    ),
    'Bàn làm việc gỗ sồi — TM-Site'
  );
});

test('resolveModel3dAssetUrl resolves relative tm-admin asset paths while blocking unsafe URLs and wrong extensions', () => {
  const httpsAdmin = 'https://admin.example.com';

  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/chair.glb', 'gltf', httpsAdmin),
    'https://admin.example.com/api/media/file/chair.glb'
  );
  assert.equal(
    resolveModel3dAssetUrl('/assets/models/lamp.gltf', 'gltf', httpsAdmin),
    'https://admin.example.com/assets/models/lamp.gltf'
  );
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/chair-poster.webp', 'poster', httpsAdmin),
    'https://admin.example.com/api/media/file/chair-poster.webp'
  );
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/chair.usdz', 'usdz', httpsAdmin),
    'https://admin.example.com/api/media/file/chair.usdz'
  );

  // Supports http:// tm-admin origin in local dev while keeping extension guards
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/desk.glb', 'gltf', 'http://localhost:3001'),
    'http://localhost:3001/api/media/file/desk.glb'
  );
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/desk.usdz', 'gltf', 'http://localhost:3001'),
    null
  );

  // Strictly blocks mismatched extensions and unsafe protocols
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/chair.usdz', 'gltf', httpsAdmin),
    null
  );
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/chair.glb', 'usdz', httpsAdmin),
    null
  );
  assert.equal(
    resolveModel3dAssetUrl('/api/media/file/chair.glb', 'poster', httpsAdmin),
    null
  );
  assert.equal(
    resolveModel3dAssetUrl('javascript:alert(1)', 'gltf', httpsAdmin),
    null
  );
  assert.equal(
    resolveModel3dAssetUrl('https://cdn.example.com/models/sofa.glb', 'gltf', httpsAdmin),
    'https://cdn.example.com/models/sofa.glb'
  );
});

test('buildProductJsonLd emits schema.org availability from explicit availability or inStock boolean fallback', () => {
  const baseProduct = {
    id: 'p1',
    slug: 'den-ban-minimal',
    name: 'Đèn bàn Minimal',
    thumbnail: { url: '/images/lamp.webp', alt: 'Đèn bàn Minimal' },
    gallery: [],
    price: { amount: 1500000, currency: 'VND' },
    category: { id: 'c1', slug: 'den', name: 'Đèn' },
    canonicalPath: '/products/den-ban-minimal',
    variants: [],
    attributes: [],
    breadcrumbs: [],
    relatedProducts: [],
  };

  const inStockLd = buildProductJsonLd('https://store.example.com', {
    ...baseProduct,
    availability: 'in_stock',
  });
  assert.equal(inStockLd.offers.availability, 'https://schema.org/InStock');

  const outOfStockLd = buildProductJsonLd('https://store.example.com', {
    ...baseProduct,
    availability: 'out_of_stock',
  });
  assert.equal(outOfStockLd.offers.availability, 'https://schema.org/OutOfStock');

  const fallbackTrueLd = buildProductJsonLd('https://store.example.com', {
    ...baseProduct,
    inStock: true,
  });
  assert.equal(fallbackTrueLd.offers.availability, 'https://schema.org/InStock');

  const fallbackFalseLd = buildProductJsonLd('https://store.example.com', {
    ...baseProduct,
    inStock: false,
  });
  assert.equal(fallbackFalseLd.offers.availability, 'https://schema.org/OutOfStock');
});
