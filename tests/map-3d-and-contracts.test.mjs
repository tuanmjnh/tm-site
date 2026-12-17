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
  extractGoogleMapsMetadata,
  validateEmbedUrl,
  validateExternalGoogleMapsUrl,
} from '../lib/maps/validate-embed-url.ts';
import { serializeCompanyLocations } from '../server/serializers/company-locations.ts';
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

  // External fallback link builder (text-only fallback when no embed/coords exist)
  const external = buildExternalGoogleMapsUrl('42 Nguyen Dinh Chieu, Q1');
  assert.equal(
    external,
    'https://www.google.com/maps/search/?api=1&query=42%20Nguyen%20Dinh%20Chieu%2C%20Q1'
  );
});

test('extractGoogleMapsMetadata & buildExternalGoogleMapsUrl prefer exact DB coordinates/PlaceID/mapUrl over street text', () => {
  const realPbEmbed =
    'https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d230.9727024867121!2d105.83686504562105!3d22.14262232675097!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x36cadeddba85fffb%3A0x17ef802b641a1640!2zTuG7mWkgdGjhuqV0IFTDrW4gU2VuIC0gRE5UTiBO4buZaSB0aOG6pXQgU2VuIFR14bqlbiAtIMSQ4bqhaSBsw70gSGFudmljbyAtIMSQ4bqhaSBsw70gSMOyYSBwaMOhdCAoVGhlIE9uZSk!5e0!3m2!1sen!2s!4v1797050528150!5m2!1sen!2s';

  const meta = extractGoogleMapsMetadata(realPbEmbed);
  assert.ok(meta);
  assert.equal(meta.lat, 22.14262232675097);
  assert.equal(meta.lng, 105.83686504562105);
  assert.equal(meta.cid, '1724738106157569600');
  assert.equal(
    meta.placeName,
    'Nội thất Tín Sen - DNTN Nội thất Sen Tuấn - Đại lý Hanvico - Đại lý Hòa phát (The One)'
  );

  // Uses exact Google Maps Business Profile URL (ll + z=17 + cid), matching CMS
  const exactPinUrl = buildExternalGoogleMapsUrl(
    'Số 21, Tổ 13A, Phường Đức Xuân, Tỉnh Thái Nguyên, Việt Nam',
    realPbEmbed
  );
  assert.equal(
    exactPinUrl,
    'https://maps.google.com/maps?ll=22.14262232675097,105.83686504562105&z=17&cid=1724738106157569600'
  );

  // Coordinate-only fallback when neither CID nor Place ID is present
  assert.equal(
    buildExternalGoogleMapsUrl('Số 21, Tổ 13A', null, {
      coordinates: { lat: 22.14262232675097, lng: 105.83686504562105 },
    }),
    'https://www.google.com/maps/search/?api=1&query=22.14262232675097%2C105.83686504562105'
  );

  // Prefers explicit validated Google Maps share link if saved in DB
  const explicitShare = buildExternalGoogleMapsUrl(
    'Số 21, Tổ 13A',
    realPbEmbed,
    { externalUrl: 'https://maps.app.goo.gl/SenTuanShowroom123' }
  );
  assert.equal(explicitShare, 'https://maps.app.goo.gl/SenTuanShowroom123');
  assert.equal(
    validateExternalGoogleMapsUrl('https://evil.example/maps'),
    null
  );

  // Supports Google Place ID (`ChIJ...`)
  const placeIdUrl = buildExternalGoogleMapsUrl('42 Nguyen Dinh Chieu', null, {
    placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
    placeName: 'Sen Tuấn Showroom',
  });
  assert.ok(placeIdUrl.includes('query_place_id=ChIJN1t_tDeuEmsRUsoyG83frY4'));

  // serializeCompanyLocations extracts coordinates, placeName, and preserves raw unstripped DB fields
  const serialized = serializeCompanyLocations(
    {
      email: 'sentuan2013@gmail.com',
      phone: '0901593666',
      addresses: [
        {
          id: 'loc-1',
          label: { vi: 'Trụ sở chính', en: 'Headquarters' },
          fullAddress: {
            vi: 'Số 21, Tổ 13A, Phường Đức Xuân, Tỉnh Thái Nguyên, Việt Nam',
            en: '21 To 13A, Duc Xuan, Thai Nguyen',
          },
          mapEmbed: realPbEmbed,
          isDefault: true,
          isActive: true,
          sortOrder: 0,
        },
      ],
    },
    'vi'
  );
  assert.equal(serialized.length, 1);
  assert.deepEqual(serialized[0].coordinates, {
    lat: 22.14262232675097,
    lng: 105.83686504562105,
  });
  assert.equal(serialized[0].externalMapUrl, exactPinUrl);
  assert.equal(
    serialized[0].placeName,
    'Nội thất Tín Sen - DNTN Nội thất Sen Tuấn - Đại lý Hanvico - Đại lý Hòa phát (The One)'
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

test('SEO JSON-LD builders emit Product images/AggregateOffer and multi-branch LocalBusiness schemas cleanly', async () => {
  const { buildLocalBusinessJsonLd, buildProductJsonLd } = await import(
    '../lib/seo/metadata.ts'
  );

  const productSchema = buildProductJsonLd('https://tm-site.example', {
    id: 'p1',
    slug: 'den-ban-3d',
    sku: 'LAMP-3D',
    barcode: '8931234567890',
    name: 'Đèn bàn kiến trúc',
    shortDescription: 'Đèn bàn nhôm CNC Ra 97+',
    thumbnail: { url: '/images/lamp-main.webp', alt: 'Đèn bàn' },
    gallery: [
      { url: '/images/lamp-main.webp', alt: 'Đèn bàn 1' },
      { url: 'https://cdn.example.com/lamp-side.webp', alt: 'Đèn bàn 2' },
    ],
    price: { amount: 2_500_000, currency: 'VND' },
    category: { id: 'c1', slug: 'chieu-sang', name: 'Chiếu sáng' },
    availability: 'in_stock',
    canonicalPath: '/products/den-ban-3d',
    variants: [
      {
        id: 'v1',
        label: 'Bản tiêu chuẩn',
        optionName: 'Phiên bản',
        price: { amount: 2_500_000, currency: 'VND' },
        availability: 'in_stock',
      },
      {
        id: 'v2',
        label: 'Bản Pro',
        optionName: 'Phiên bản',
        price: { amount: 3_200_000, currency: 'VND' },
        availability: 'in_stock',
      },
    ],
    attributes: [],
    breadcrumbs: [],
    relatedProducts: [],
  });

  assert.deepEqual(productSchema.image, [
    'https://tm-site.example/images/lamp-main.webp',
    'https://cdn.example.com/lamp-side.webp',
  ]);
  assert.equal(productSchema.gtin, '8931234567890');
  assert.equal(productSchema.offers['@type'], 'AggregateOffer');
  assert.equal(productSchema.offers.lowPrice, 2_500_000);
  assert.equal(productSchema.offers.highPrice, 3_200_000);

  const localBusiness = buildLocalBusinessJsonLd('https://tm-site.example', {
    brand: {
      name: 'Sen Tuấn',
      tagline: 'Showroom chính hãng',
      description: 'Thiết bị cao cấp',
      logoUrl: '/tenants/default/logo.svg',
    },
    locale: 'vi',
    supportedLocales: ['vi', 'en'],
    currency: 'VND',
    contact: {
      email: 'hello@example.com',
      phone: '0909123456',
      address: '42 Nguyễn Đình Chiểu, Q1',
      hours: '08:30 - 18:30',
      locations: [
        {
          id: 'hcm',
          label: 'Showroom Quận 1',
          address: '42 Nguyễn Đình Chiểu, Q1',
          coordinates: { lat: 10.7865, lng: 106.7012 },
          phone: '0909123456',
          externalMapUrl: 'https://www.google.com/maps/search/?api=1&query=10.7865%2C106.7012',
          isDefault: true,
          sortOrder: 0,
        },
        {
          id: 'hn',
          label: 'Chi nhánh Hà Nội',
          address: '18 Tràng Tiền, Hà Nội',
          phone: '0909654321',
          externalMapUrl: 'https://www.google.com/maps/search/?api=1&query=18',
          isDefault: false,
          sortOrder: 1,
        },
      ],
    },
    features: {
      accountEnabled: true,
      commerceEnabled: true,
      searchEnabled: true,
    },
  });

  assert.ok(Array.isArray(localBusiness['@graph']));
  assert.equal(localBusiness['@graph'].length, 2);
  assert.equal(localBusiness['@graph'][0]['@type'], 'Store');
  assert.equal(
    localBusiness['@graph'][0].address.streetAddress,
    '42 Nguyễn Đình Chiểu, Q1'
  );
  assert.deepEqual(localBusiness['@graph'][0].geo, {
    '@type': 'GeoCoordinates',
    latitude: 10.7865,
    longitude: 106.7012,
  });
});

test('catalog filter helpers parse price bounds, normalize swapped min/max, and handle attribute tokens', async () => {
  const {
    encodeAttrFilter,
    parseAttrFilters,
    parsePriceParam,
    normalizePriceRange,
    buildAdaptivePricePresets,
  } = await import('../lib/storefront/catalog-filters.ts');

  const encoded = encodeAttrFilter('Chất liệu', 'Nhôm 6063-T5');
  assert.equal(encoded, 'Chất liệu::Nhôm 6063-T5');

  const parsed = parseAttrFilters([
    encoded,
    'chất liệu::nhôm 6063-t5', // duplicate case-insensitive
    'CRI::Ra 97+',
    'invalid-without-separator',
    '::empty-key',
  ]);
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], { key: 'Chất liệu', value: 'Nhôm 6063-T5' });
  assert.deepEqual(parsed[1], { key: 'CRI', value: 'Ra 97+' });

  assert.equal(parsePriceParam('2.500.000'), 2500000);
  assert.equal(parsePriceParam(''), undefined);

  const normalized = normalizePriceRange(5_000_000, 1_500_000);
  assert.deepEqual(normalized, { minPrice: 1_500_000, maxPrice: 5_000_000 });

  const presets = buildAdaptivePricePresets(
    { min: 800_000, max: 18_000_000, currency: 'VND' },
    'vi'
  );
  assert.ok(presets.length >= 2);
  assert.equal(presets[0].minPrice, undefined);
  assert.ok(typeof presets[0].maxPrice === 'number');
  assert.equal(presets[presets.length - 1].maxPrice, undefined);
  assert.ok(typeof presets[presets.length - 1].minPrice === 'number');
});

test('tag-based server TTL cache evicts selectively by tag and maps revalidation paths safely', async () => {
  const {
    withServerTtlCache,
    invalidateServerTtlCacheByTags,
    invalidateServerTtlCache,
  } = await import('../lib/cache/server-memory-cache.ts');
  const { CACHE_TAGS, resolveRevalidationPathsForTags } = await import(
    '../lib/cache/policy.ts'
  );

  invalidateServerTtlCache();

  let productLoads = 0;
  let bootstrapLoads = 0;

  const p1 = await withServerTtlCache(
    'test:prod:lamp',
    60_000,
    async () => {
      productLoads += 1;
      return { id: 'lamp', v: productLoads };
    },
    { tags: [CACHE_TAGS.products, CACHE_TAGS.product('lamp')] }
  );
  const b1 = await withServerTtlCache(
    'test:boot:vi',
    60_000,
    async () => {
      bootstrapLoads += 1;
      return { brand: 'TM', v: bootstrapLoads };
    },
    { tags: [CACHE_TAGS.bootstrap] }
  );

  assert.equal(p1.v, 1);
  assert.equal(b1.v, 1);

  // Evicting only product:lamp must NOT evict bootstrap
  const evicted1 = invalidateServerTtlCacheByTags([CACHE_TAGS.product('lamp')]);
  assert.equal(evicted1, 1);

  const p2 = await withServerTtlCache(
    'test:prod:lamp',
    60_000,
    async () => {
      productLoads += 1;
      return { id: 'lamp', v: productLoads };
    },
    { tags: [CACHE_TAGS.products, CACHE_TAGS.product('lamp')] }
  );
  const b2 = await withServerTtlCache(
    'test:boot:vi',
    60_000,
    async () => {
      bootstrapLoads += 1;
      return { brand: 'TM', v: bootstrapLoads };
    },
    { tags: [CACHE_TAGS.bootstrap] }
  );
  assert.equal(p2.v, 2);
  assert.equal(b2.v, 1); // Bootstrap remained cached!

  // tm:all clears everything
  const evictedAll = invalidateServerTtlCacheByTags([CACHE_TAGS.all]);
  assert.ok(evictedAll >= 2);

  // Path resolver maps valid tags and ignores unsafe slugs
  const paths = resolveRevalidationPathsForTags([
    'tm:product:den-ban-cnc',
    'tm:category:chieu-sang',
    'tm:content:huong-dan-chon-den',
    'tm:product:../evil',
  ]);
  assert.ok(paths.includes('/products/den-ban-cnc'));
  assert.ok(paths.includes('/categories/chieu-sang'));
  assert.ok(paths.includes('/articles/huong-dan-chon-den'));
  assert.ok(paths.includes('/content/huong-dan-chon-den'));
  assert.ok(!paths.some((p) => p.includes('..')));
});

