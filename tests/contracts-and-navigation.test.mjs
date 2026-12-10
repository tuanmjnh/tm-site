import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COLLECTION_REGISTRY,
  DATA_CONTRACT_SCHEMA_VERSION,
  getCollectionContract,
} from '@tuanmjnh/tm-data-contracts/registry';
import {
  OrderAdminDocSchema,
  OrderSiteCompatDocSchema,
  PromotionDocSchema,
  ORDER_PRIVATE_FIELDS,
} from '@tuanmjnh/tm-data-contracts/commerce';
import {
  MenuGroupDocSchema,
  MenuItemDocSchema,
  SiteMenuDocSchema,
} from '@tuanmjnh/tm-data-contracts/navigation';
import { PRODUCT_PRIVATE_FIELDS } from '@tuanmjnh/tm-data-contracts/catalog';
import { buildPublicMenuTree } from '@tuanmjnh/tm-admin-contracts/public/v1';
import { sanitizePublicHref } from '@tuanmjnh/tm-core';
import { redactMongoUriCredentials } from '@tuanmjnh/tm-mongo';

test('tm-data-contracts registry exposes shared TM-Admin collections', () => {
  assert.ok(typeof DATA_CONTRACT_SCHEMA_VERSION === 'string' && DATA_CONTRACT_SCHEMA_VERSION.length > 0);
  assert.ok(Array.isArray(COLLECTION_REGISTRY) && COLLECTION_REGISTRY.length > 0);

  for (const name of [
    'products',
    'categories',
    'orders',
    'promotions',
    'menus',
    'menu_items',
    'site_menus',
  ]) {
    const contract = getCollectionContract(name);
    assert.ok(contract, `Expected collection contract for "${name}"`);
    assert.equal(contract.collectionName, name);
  }

  assert.ok(PRODUCT_PRIVATE_FIELDS.includes('costPrice'));
  assert.ok(ORDER_PRIVATE_FIELDS.includes('idempotencyKey'));
});

test('converged public order document satisfies OrderAdminDocSchema and OrderSiteCompatDocSchema', () => {
  const now = new Date();
  const sampleOrder = {
    orderCode: 'TM-2612-ABCDEF',
    code: 'TM-2612-ABCDEF',
    channel: 'website',
    status: 'pending',
    paymentStatus: 'unpaid',
    paidAmount: 0,
    paymentMethod: 'cod',
    customerName: 'Nguyen Van A',
    customerEmail: 'a@example.com',
    customerPhone: '0909123456',
    phone: '0909123456',
    shippingAddress: {
      fullName: 'Nguyen Van A',
      phone: '0909123456',
      address: '42 Nguyen Dinh Chieu',
      city: 'Ho Chi Minh City',
    },
    shippingCity: 'Ho Chi Minh City',
    note: '',
    promoCode: '',
    subtotal: 2_500_000,
    discount: 0,
    discountAmount: 0,
    shippingFee: 45_000,
    total: 2_545_000,
    grandTotal: 2_545_000,
    currency: 'VND',
    itemCount: 1,
    items: [
      {
        productId: 'prod-1',
        name: 'Sample Product',
        productName: 'Sample Product',
        sku: 'SKU-01',
        variantLabel: 'Default',
        quantity: 1,
        unitPrice: 2_500_000,
        lineTotal: 2_500_000,
      },
    ],
    userId: 'guest',
    source: 'tm-site',
    idempotencyKey: 'idem-12345678-abcd',
    createdAt: now,
    updatedAt: now,
  };

  assert.doesNotThrow(() => OrderAdminDocSchema.parse(sampleOrder));
  assert.doesNotThrow(() => OrderSiteCompatDocSchema.parse(sampleOrder));
});

test('navigation schemas and nested buildPublicMenuTree preserve hierarchy and sanitize unsafe URLs', () => {
  const group = MenuGroupDocSchema.parse({
    title: { vi: 'Menu chính', en: 'Header Menu' },
    slug: { vi: 'header-menu', en: 'header-menu' },
    location: 'header',
    isActive: true,
  });
  assert.equal(group.location, 'header');

  const item = MenuItemDocSchema.parse({
    menuId: 'grp-1',
    location: 'header',
    label: { vi: 'Sản phẩm', en: 'Products' },
    href: { vi: '/products', en: '/products' },
    linkType: 'internal',
    sortOrder: 1,
    openInNewTab: false,
    active: true,
  });
  assert.equal(item.linkType, 'internal');

  const siteMenu = SiteMenuDocSchema.parse({
    key: 'header',
    slug: 'header',
    items: [
      {
        id: 'root-1',
        label: 'Catalog',
        href: '/products',
        order: 1,
        children: [
          {
            id: 'child-1',
            label: 'Lighting',
            href: '/categories/lighting',
            order: 1,
          },
        ],
      },
    ],
  });
  assert.equal(siteMenu.items.length, 1);

  const tree = buildPublicMenuTree([
    {
      id: 'child-2',
      menuId: 'header',
      location: 'header',
      label: 'Child B',
      href: '/categories/b',
      linkType: 'internal',
      parentId: 'root-1',
      openInNewTab: false,
      sortOrder: 2,
    },
    {
      id: 'root-1',
      menuId: 'header',
      location: 'header',
      label: 'Products',
      href: '/products',
      linkType: 'internal',
      parentId: null,
      openInNewTab: false,
      sortOrder: 1,
    },
    {
      id: 'child-1',
      menuId: 'header',
      location: 'header',
      label: 'Child A',
      href: '/categories/a',
      linkType: 'internal',
      parentId: 'root-1',
      openInNewTab: false,
      sortOrder: 1,
    },
  ]);

  assert.equal(tree.length, 1);
  assert.equal(tree[0].id, 'root-1');
  assert.equal(tree[0].children.length, 2);
  assert.equal(tree[0].children[0].id, 'child-1');
  assert.equal(tree[0].children[1].id, 'child-2');

  assert.equal(sanitizePublicHref('javascript:alert(1)'), '/');
  assert.equal(sanitizePublicHref('data:text/html,<script>alert(1)</script>'), '/');
  assert.equal(sanitizePublicHref('/products/demo'), '/products/demo');
  assert.equal(sanitizePublicHref('https://tm-site.example/docs'), 'https://tm-site.example/docs');
});

test('PromotionDocSchema and redactMongoUriCredentials enforce safe boundaries', () => {
  const promo = PromotionDocSchema.parse({
    code: 'WELCOME10',
    name: 'Welcome 10%',
    discountType: 'percent',
    discountValue: 10,
    channel: 'website',
    status: 'active',
  });
  assert.equal(promo.code, 'WELCOME10');

  const redacted = redactMongoUriCredentials(
    'mongodb+srv://admin:supersecret@cluster0.example.mongodb.net/tm_admin'
  );
  assert.ok(!redacted.includes('supersecret'));
  assert.ok(redacted.includes('cluster0.example.mongodb.net'));
});
