import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSharePlatformLinks,
  formatSharePostText,
  resolveAbsoluteShareUrl,
} from '../lib/share/share-links.ts';

test('resolveAbsoluteShareUrl resolves safe HTTP(S) and relative paths while blocking unsafe protocols', () => {
  assert.equal(
    resolveAbsoluteShareUrl('/products/den-ban', 'https://store.example.com'),
    'https://store.example.com/products/den-ban'
  );
  assert.equal(
    resolveAbsoluteShareUrl('https://cdn.example.com/og.png', 'https://store.example.com'),
    'https://cdn.example.com/og.png'
  );
  assert.equal(resolveAbsoluteShareUrl('javascript:alert(1)', 'https://store.example.com'), '');
  assert.equal(resolveAbsoluteShareUrl('//evil.example/a', 'https://store.example.com'), '');
  assert.equal(resolveAbsoluteShareUrl('https://user:pass@store.example.com/x'), '');
});

test('formatSharePostText builds clean multi-line caption with brand, description, and URL', () => {
  const caption = formatSharePostText({
    title: 'Đèn bàn CNC Ra97+',
    description: 'Ánh sáng chuẩn màu cho bàn làm việc kiến trúc.',
    url: 'https://store.example.com/products/den-ban-cnc',
    brandName: 'TM-Site',
  });

  assert.ok(caption.includes('Đèn bàn CNC Ra97+ — TM-Site'));
  assert.ok(caption.includes('Ánh sáng chuẩn màu cho bàn làm việc kiến trúc.'));
  assert.ok(caption.endsWith('https://store.example.com/products/den-ban-cnc'));

  // Does not duplicate brand if title already includes it
  const noDup = formatSharePostText({
    title: 'Đèn bàn CNC — TM-Site',
    url: 'https://store.example.com/products/den-ban-cnc',
    brandName: 'TM-Site',
  });
  assert.equal(noDup.match(/TM-Site/g)?.length, 1);
});

test('buildSharePlatformLinks emits encoded share/composer URLs for major platforms and includes Pinterest when imageUrl is valid', () => {
  const withImg = buildSharePlatformLinks({
    url: 'https://store.example.com/content/cam-nang-anh-sang',
    title: 'Cẩm nang chiếu sáng',
    description: 'Hướng dẫn chọn nhiệt độ màu 3000K-4000K.',
    imageUrl: 'https://cdn.example.com/cover.webp',
    brandName: 'TM-Site',
  });

  const ids = withImg.map((p) => p.id);
  for (const expected of [
    'facebook',
    'x',
    'threads',
    'linkedin',
    'telegram',
    'whatsapp',
    'reddit',
    'pinterest',
    'email',
  ]) {
    assert.ok(ids.includes(expected), `Missing platform: ${expected}`);
  }

  const fb = withImg.find((p) => p.id === 'facebook');
  assert.ok(fb?.href.includes(encodeURIComponent('https://store.example.com/content/cam-nang-anh-sang')));

  const pin = withImg.find((p) => p.id === 'pinterest');
  assert.ok(pin?.href.includes(encodeURIComponent('https://cdn.example.com/cover.webp')));

  const withoutImg = buildSharePlatformLinks({
    url: 'https://store.example.com/content/cam-nang-anh-sang',
    title: 'Cẩm nang chiếu sáng',
  });
  assert.ok(!withoutImg.some((p) => p.id === 'pinterest'));
});
