import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COLLECTION_REGISTRY,
  COMPANY_PRIVATE_FIELDS,
  CompanyAddressDocSchema,
  CompanyDocSchema,
  MEDIA_PRIVATE_FIELDS,
  MediaAssetDocSchema,
  PRODUCT_PRIVATE_FIELDS,
  ProductDocSchema,
  ProductModel3DDocSchema,
  getCollectionContract,
} from '@tuanmjnh/tm-data-contracts';
import {
  buildExternalGoogleMapsUrl,
  validateEmbedUrl,
} from '../lib/maps/validate-embed-url.ts';
import { validateModel3dUrl } from '../lib/media/validate-model3d-url.ts';

test('tm-data-contracts@0.2.0 registers media_assets, companies, and products with private-field metadata', () => {
  const mediaContract = getCollectionContract('media_assets');
  assert.ok(mediaContract, 'Expected collection contract for media_assets');
  assert.equal(mediaContract.collectionName, 'media_assets');

  assert.ok(Array.isArray(COLLECTION_REGISTRY) && COLLECTION_REGISTRY.length > 0);
  assert.ok(PRODUCT_PRIVATE_FIELDS.includes('costPrice'));
  assert.ok(MEDIA_PRIVATE_FIELDS.includes('providerMeta'));
  assert.ok(MEDIA_PRIVATE_FIELDS.includes('uploadedBy'));
  assert.ok(Array.isArray(COMPANY_PRIVATE_FIELDS));

  const parsedMedia = MediaAssetDocSchema.parse({
    name: 'lamp-hero.glb',
    url: 'https://cdn.example.com/models/lamp-hero.glb',
    provider: 's3',
    resourceType: 'model3d',
    mimeType: 'model/gltf-binary',
    sizeBytes: 2_450_000,
    status: 'ready',
  });
  assert.equal(parsedMedia.resourceType, 'model3d');
  assert.equal(parsedMedia.status, 'ready');
});

test('CompanyDocSchema supports both legacy company.address and canonical company.addresses[] with mapEmbed', () => {
  // 1. Legacy scalar string address
  const legacyScalar = CompanyDocSchema.parse({
    key: 'primary',
    companyName: { vi: 'Công ty TNHH TM', en: 'TM Co., Ltd.' },
    address: '42 Nguyễn Đình Chiểu, Quận 1, TP.HCM',
    email: 'hello@tm-site.example',
    phone: '02838901200',
  });
  assert.equal(legacyScalar.address, '42 Nguyễn Đình Chiểu, Quận 1, TP.HCM');

  // 2. Legacy array address
  const legacyArray = CompanyDocSchema.parse({
    key: 'primary',
    name: { vi: 'Sen Tuấn', en: 'Sen Tuan' },
    address: [
      {
        address: { vi: '123 Lê Lợi, Q.1', en: '123 Le Loi, D.1' },
        isDefault: true,
        sortOrder: 0,
        mapEmbed: 'https://www.google.com/maps/embed?pb=!1m18!1m12',
      },
    ],
  });
  assert.ok(Array.isArray(legacyArray.address));

  // 3. Canonical addresses[] multi-branch structure
  const canonical = CompanyDocSchema.parse({
    key: 'primary',
    companyName: { vi: 'TM Showroom', en: 'TM Showroom' },
    addresses: [
      {
        id: 'hcm-q1',
        label: { vi: 'Showroom Quận 1', en: 'District 1 Showroom' },
        fullAddress: {
          vi: '42 Nguyễn Đình Chiểu, Quận 1, TP.HCM',
          en: '42 Nguyen Dinh Chieu, District 1, HCMC',
        },
        phone: '+84 28 3890 1200',
        email: 'hcm@tm-site.example',
        mapEmbed: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3',
        isDefault: true,
        isActive: true,
        sortOrder: 1,
      },
      {
        id: 'hn-hk',
        label: { vi: 'Chi nhánh Hà Nội', en: 'Hanoi Branch' },
        fullAddress: { vi: '18 Tràng Tiền, Hoàn Kiếm, Hà Nội', en: '18 Trang Tien, Hanoi' },
        mapEmbed: null,
        isDefault: false,
        isActive: true,
        sortOrder: 2,
      },
    ],
  });

  assert.equal(canonical.addresses?.length, 2);
  const firstBranch = CompanyAddressDocSchema.parse(canonical.addresses[0]);
  assert.equal(firstBranch.id, 'hcm-q1');
  assert.equal(firstBranch.isDefault, true);
  assert.equal(firstBranch.isActive, true);
});

test('validateEmbedUrl allows only HTTPS allowlisted Google Maps embed URLs and rejects raw HTML or untrusted hosts', () => {
  // Valid classic Google Maps embed
  const validClassic = validateEmbedUrl(
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3919.123'
  );
  assert.ok(validClassic?.startsWith('https://www.google.com/maps/embed?'));

  // Valid maps.google.com output=embed
  const validOutputEmbed = validateEmbedUrl(
    'https://maps.google.com/maps?q=Ho+Chi+Minh+City&output=embed'
  );
  assert.ok(validOutputEmbed?.includes('output=embed'));

  // Embed API v1 requires key (rejected without key, accepted when key is provided)
  assert.equal(
    validateEmbedUrl('https://www.google.com/maps/embed/v1/place?q=District+1'),
    null
  );
  const validV1WithKey = validateEmbedUrl(
    'https://www.google.com/maps/embed/v1/place?q=District+1',
    { embedApiKey: 'test-browser-key-123' }
  );
  assert.ok(validV1WithKey?.includes('key=test-browser-key-123'));

  // Rejected inputs: raw iframe HTML, HTTP, javascript:, data:, untrusted host, credentials
  assert.equal(
    validateEmbedUrl(
      '<iframe src="https://www.google.com/maps/embed?pb=123"></iframe>'
    ),
    null
  );
  assert.equal(
    validateEmbedUrl('http://www.google.com/maps/embed?pb=123'),
    null
  );
  assert.equal(validateEmbedUrl('javascript:alert(1)'), null);
  assert.equal(validateEmbedUrl('data:text/html,<h1>hi</h1>'), null);
  assert.equal(
    validateEmbedUrl('https://evil.example/maps/embed?pb=123'),
    null
  );
  assert.equal(
    validateEmbedUrl('https://user:pass@www.google.com/maps/embed?pb=123'),
    null
  );
  assert.equal(
    validateEmbedUrl('https://www.google.com/search?q=not-a-map'),
    null
  );

  // External fallback link builder
  const external = buildExternalGoogleMapsUrl('42 Nguyen Dinh Chieu, Q1');
  assert.ok(
    external.startsWith('https://www.google.com/maps/search/?api=1&query=')
  );
});

test('ProductDocSchema & ProductModel3DDocSchema handle products with and without model3d', () => {
  const without3d = ProductDocSchema.parse({
    sku: 'LAMP-001',
    name: { vi: 'Đèn bàn kiến trúc', en: 'Architectural Desk Lamp' },
    slug: { vi: 'den-ban-kien-truc', en: 'architectural-desk-lamp' },
    price: 2_900_000,
    status: 'active',
  });
  assert.equal(without3d.model3d, undefined);

  const with3d = ProductDocSchema.parse({
    sku: 'LAMP-002',
    name: { vi: 'Đèn sàn 3D', en: 'Floor Lamp 3D' },
    slug: { vi: 'den-san-3d', en: 'floor-lamp-3d' },
    price: 4_500_000,
    status: 'active',
    model3d: {
      url: 'https://cdn.example.com/models/floor-lamp.glb',
      format: 'glb',
      posterUrl: 'https://cdn.example.com/images/floor-lamp-poster.webp',
      usdzUrl: 'https://cdn.example.com/models/floor-lamp.usdz',
      autoRotate: false,
      cameraControls: true,
      autoPlayAnimation: false,
      fileSizeBytes: 3_200_000,
    },
  });

  assert.equal(with3d.model3d?.format, 'glb');
  assert.equal(with3d.model3d?.autoRotate, false);
  assert.equal(with3d.model3d?.cameraControls, true);

  const model3dDefaults = ProductModel3DDocSchema.parse({
    url: 'https://cdn.example.com/models/desk.glb',
    posterUrl: 'https://cdn.example.com/images/desk.webp',
  });
  assert.equal(model3dDefaults.format, 'glb');
  assert.equal(model3dDefaults.autoRotate, false);
  assert.equal(model3dDefaults.cameraControls, true);
});

test('validateModel3dUrl enforces HTTPS/relative safety and strictly separates USDZ from GLTF/GLB', () => {
  // Valid GLB/GLTF & relative path
  assert.equal(
    validateModel3dUrl('https://cdn.example.com/assets/chair.glb', 'gltf'),
    'https://cdn.example.com/assets/chair.glb'
  );
  assert.equal(
    validateModel3dUrl('/models/chair.gltf', 'gltf'),
    '/models/chair.gltf'
  );

  // CRITICAL: usdzUrl must NEVER be accepted as a GLTF/GLB loader URL
  assert.equal(
    validateModel3dUrl('https://cdn.example.com/assets/chair.usdz', 'gltf'),
    null
  );
  assert.equal(
    validateModel3dUrl('https://cdn.example.com/assets/chair.usdz', 'usdz'),
    'https://cdn.example.com/assets/chair.usdz'
  );
  assert.equal(
    validateModel3dUrl('https://cdn.example.com/assets/chair.glb', 'usdz'),
    null
  );

  // Reject unsafe protocols, protocol-relative URLs, and private/loopback networks
  assert.equal(
    validateModel3dUrl('http://cdn.example.com/assets/chair.glb', 'gltf'),
    null
  );
  assert.equal(validateModel3dUrl('javascript:alert(1)', 'gltf'), null);
  assert.equal(validateModel3dUrl('//evil.example/chair.glb', 'gltf'), null);
  assert.equal(
    validateModel3dUrl('https://localhost/models/chair.glb', 'gltf'),
    null
  );
  assert.equal(
    validateModel3dUrl('https://127.0.0.1/models/chair.glb', 'gltf'),
    null
  );
  assert.equal(
    validateModel3dUrl('https://192.168.1.20/models/chair.glb', 'gltf'),
    null
  );
});

test('normalizeMongoValue converts raw BSON ObjectIds so tm-data-contracts@0.2.0 schemas never throw this.toHexString is not a function', async () => {
  const { default: mongoose } = await import('mongoose');
  const { normalizeMongoValue } = await import(
    '../server/serializers/normalize-mongo-doc.ts'
  );

  const rawCompany = {
    _id: new mongoose.Types.ObjectId(),
    key: 'primary',
    companyName: { vi: 'Công ty Sen Tuấn', en: 'Sen Tuan' },
    address: '42 Nguyễn Đình Chiểu, Q1',
    addresses: [
      {
        id: 'main',
        label: { vi: 'Showroom Q1', en: 'D1 Showroom' },
        fullAddress: { vi: '42 Nguyễn Đình Chiểu, Q1', en: '42 NDC, D1' },
        mapEmbed: 'https://www.google.com/maps/embed?pb=!1m18',
        isDefault: true,
        isActive: true,
        sortOrder: 0,
      },
    ],
  };

  const normalizedCompany = normalizeMongoValue(rawCompany);
  const parsedCompany = CompanyDocSchema.safeParse(normalizedCompany);
  assert.equal(parsedCompany.success, true);
  assert.equal(typeof parsedCompany.data?._id, 'string');

  const rawModel3d = {
    url: 'https://cdn.example.com/models/lamp.glb',
    format: 'glb',
    posterUrl: 'https://cdn.example.com/posters/lamp.webp',
    assetId: new mongoose.Types.ObjectId(),
    posterAssetId: new mongoose.Types.ObjectId(),
  };

  const normalizedModel3d = normalizeMongoValue(rawModel3d);
  const parsedModel3d = ProductModel3DDocSchema.safeParse(normalizedModel3d);
  assert.equal(parsedModel3d.success, true);
  assert.equal(typeof parsedModel3d.data?.assetId, 'string');
});

