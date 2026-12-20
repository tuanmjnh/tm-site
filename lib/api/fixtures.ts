import 'server-only';
import {
  PublicBootstrapResponseSchema,
  PublicBrandingResponseSchema,
  PublicPagesResponseSchema,
  PublicPostsResponseSchema,
  PublicProductsResponseSchema,
  PublicRedirectListResponseSchema,
  assertNoPrivatePublicFields,
  parsePublicContract,
  type PublicBootstrapResponse,
  type PublicBrandingResponse,
  type PublicPagesResponse,
  type PublicPostsResponse,
  type PublicProductsResponse,
  type PublicRedirectListResponse,
} from '@tuanmjnh/tm-admin-contracts/public/v1';

/**
 * Contract-validated VI & EN fixtures conforming 1:1 to `@tuanmjnh/tm-admin-contracts@0.2.0` (public/v1).
 * Includes generated studio photography assets stored under `/public/images/*` and multi-format journal posts.
 */

function buildBootstrapFixture(locale: 'vi' | 'en'): PublicBootstrapResponse {
  const isEn = locale === 'en';
  const parsed = parsePublicContract(PublicBootstrapResponseSchema, {
    locale,
    defaultLocale: 'vi',
    languages: [
      { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', isDefault: true },
      { code: 'en', name: 'English', nativeName: 'English', isDefault: false },
    ],
    company: {
      companyName: 'TM-Site Architecture & Hardware Co., Ltd.',
      brandName: 'TM-Site',
      email: 'hello@tm-site.example',
      phone: '+84 28 3890 1200',
      hotline: '+84 28 3890 1200',
      address: isEn
        ? 'Floor 6, 42 Nguyen Dinh Chieu, District 1, Ho Chi Minh City, Vietnam'
        : 'Tầng 6, 42 Nguyễn Đình Chiểu, Quận 1, TP. Hồ Chí Minh',
      about: isEn
        ? 'Architectural CRI 97+ luminaires, CNC-machined workspace systems, acoustic panels, and precision hardware engineered for quiet studio environments.'
        : 'Thiết bị chiếu sáng kiến trúc chuẩn CRI 97+, hệ bàn làm việc nhôm CNC, vật liệu tiêu âm và phần cứng chính xác cho không gian làm việc tinh gọn.',
      website: 'https://tm-site.example',
    },
    seo: {
      titleTemplate: '%s — TM-Site',
      siteShortName: 'TM-Site',
    },
    localization: {
      fallbackLocale: 'vi',
      autoDetectLocale: false,
      urlStrategy: 'prefix_except_default',
      country: 'VN',
      measurementUnit: 'metric',
    },
    dateTime: {
      timezone: 'Asia/Ho_Chi_Minh',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24h',
      firstDayOfWeek: 'monday',
      numberFormat: isEn ? 'en-US' : 'vi-VN',
    },
    currency: {
      baseCurrency: 'VND',
      currencyPosition: 'suffix',
      currencySpace: true,
      decimalPlaces: 0,
      taxEnabled: true,
      taxRate: 10,
      taxInclusive: true,
      currencies: [
        {
          code: 'VND',
          name: 'Vietnamese Dong',
          symbol: '₫',
          exchangeRate: 1,
          decimalPlaces: 0,
        },
        {
          code: 'USD',
          name: 'US Dollar',
          symbol: '$',
          exchangeRate: 25400,
          decimalPlaces: 2,
        },
      ],
    },
    menus: {
      header: [
        {
          id: 'menu-h-1',
          menuId: 'header',
          location: 'header',
          label: isEn ? 'Products' : 'Sản phẩm',
          href: '/products',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 1,
        },
        {
          id: 'menu-h-2',
          menuId: 'header',
          location: 'header',
          label: isEn ? 'Journal' : 'Bài viết',
          href: '/articles',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 2,
        },
        {
          id: 'menu-h-3',
          menuId: 'header',
          location: 'header',
          label: isEn ? 'About' : 'Giới thiệu',
          href: '/about',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 3,
        },
        {
          id: 'menu-h-5',
          menuId: 'header',
          location: 'header',
          label: isEn ? 'Contact' : 'Liên hệ',
          href: '/contact',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 5,
        },
      ],
      footer: [
        {
          id: 'menu-f-1',
          menuId: 'footer',
          location: 'footer',
          label: isEn ? 'All Products' : 'Toàn bộ sản phẩm',
          href: '/products',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 1,
        },
        {
          id: 'menu-f-2',
          menuId: 'footer',
          location: 'footer',
          label: isEn ? 'Multi-Format Journal' : 'Tạp chí đa định dạng',
          href: '/articles',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 2,
        },
        {
          id: 'menu-f-3',
          menuId: 'footer',
          location: 'footer',
          label: isEn ? 'Search Catalog' : 'Tìm kiếm danh mục',
          href: '/search',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 3,
        },
        {
          id: 'menu-f-4',
          menuId: 'footer',
          location: 'footer',
          label: isEn ? 'About TM-Site' : 'Giới thiệu công ty',
          href: '/about',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 4,
        },
      ],
      quick: [
        {
          id: 'menu-q-1',
          menuId: 'quick',
          location: 'quick',
          label: isEn ? 'Home' : 'Trang chủ',
          href: '/',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 1,
        },
        {
          id: 'menu-q-2',
          menuId: 'quick',
          location: 'quick',
          label: isEn ? 'Products' : 'Sản phẩm',
          href: '/products',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 2,
        },
        {
          id: 'menu-q-3',
          menuId: 'quick',
          location: 'quick',
          label: isEn ? 'Scan QR' : 'Quét QR',
          href: '/scan',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 3,
        },
        {
          id: 'menu-q-4',
          menuId: 'quick',
          location: 'quick',
          label: isEn ? 'Account' : 'Tài khoản',
          href: '/account',
          linkType: 'internal',
          parentId: null,
          openInNewTab: false,
          sortOrder: 4,
        },
      ],
    },
    categories: [
      {
        id: 'cat-luminaires',
        type: 'product',
        parentId: null,
        name: isEn ? 'Architectural Lighting' : 'Chiếu sáng kiến trúc',
        slug: 'chieu-sang-kien-truc',
      },
      {
        id: 'cat-workspace',
        type: 'product',
        parentId: null,
        name: isEn ? 'Workspace Systems' : 'Hệ thống bàn làm việc',
        slug: 'ban-lam-viec',
      },
      {
        id: 'cat-acoustics',
        type: 'product',
        parentId: null,
        name: isEn ? 'Acoustic Panels' : 'Vật liệu tiêu âm',
        slug: 'tieu-am-khong-gian',
      },
      {
        id: 'cat-hardware',
        type: 'product',
        parentId: null,
        name: isEn ? 'Precision Hardware' : 'Phần cứng chính xác',
        slug: 'phan-cung-chinh-xac',
      },
      {
        id: 'cat-post-tech',
        type: 'post',
        parentId: null,
        name: isEn ? 'Engineering & Architecture' : 'Kỹ thuật & Kiến trúc',
        slug: 'ky-thuat-kien-truc',
      },
    ],
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

function buildBrandingFixture(locale: 'vi' | 'en'): PublicBrandingResponse {
  const isEn = locale === 'en';
  return parsePublicContract(PublicBrandingResponseSchema, {
    version: 'v1',
    tenantCode: 'default',
    brand: {
      name: 'TM-Site',
      shortName: 'TM-Site',
      tagline: isEn
        ? 'Architectural lighting & precision workspace hardware'
        : 'Thiết bị kiến trúc & không gian làm việc tinh gọn',
      description: isEn
        ? 'Precision CNC lighting, ergonomic desk architecture, recycled acoustic panels, and technical hardware designed in Ho Chi Minh City.'
        : 'Chiếu sáng chuẩn CRI 97+, cấu trúc bàn làm việc nhôm CNC, vật liệu tiêu âm và phụ kiện cơ khí chính xác cho studio hiện đại.',
      primaryColor: '#4f46e5',
      accentColor: '#38bdf8',
      backgroundColor: '#0b101d',
      themeColor: '#0b101d',
      gradientFrom: '#0f172a',
      gradientTo: '#312e81',
      monogram: 'TM',
    },
    assets: {
      logo: '/tenants/default/logo.svg',
      appleTouchIcon: '/tenants/default/apple-touch-icon.png',
      pwa192: '/tenants/default/pwa-192.png',
      pwa384: '/tenants/default/pwa-384.png',
      pwa512: '/tenants/default/pwa-512.png',
      pwaMaskable192: '/tenants/default/pwa-maskable-192.png',
      pwaMaskable512: '/tenants/default/pwa-maskable-512.png',
    },
  });
}

function buildProductsFixture(locale: 'vi' | 'en'): PublicProductsResponse {
  const isEn = locale === 'en';
  const parsed = parsePublicContract(PublicProductsResponseSchema, {
    locale,
    page: 1,
    limit: 50,
    total: 8,
    items: [
      {
        id: 'prod-lm-01',
        sku: 'TM-LM-01',
        barcode: '8936000001014',
        uom: isEn ? 'set' : 'bộ',
        productType: 'variable',
        name: isEn
          ? 'Lumen Bar 01 Linear Task Lamp'
          : 'Đèn bàn tuyến tính Lumen Bar 01',
        slug: 'den-ban-tuyen-tinh-lumen-bar-01',
        description: isEn
          ? '<p>Lumen Bar 01 is engineered for architects, designers, and engineers who demand uniform glare-free desk illumination without screen reflection.</p><h3>Asymmetric 45° Anti-Glare Optics</h3><p>Precision PMMA optical lenses direct 100% of luminous flux across the desk plane, keeping UGR below 16 during late-night studio sessions.</p><ul><li>Full-spectrum Ra 97+ LED array (R9 &gt; 92) for print-accurate color rendering.</li><li>Machined rotary dimmer with ambient luminance sensor.</li><li>Detachable braided USB-C PD 36W power cable.</li></ul>'
          : '<p>Lumen Bar 01 được phát triển cho kiến trúc sư, nhà thiết kế và kỹ sư cần nguồn sáng phẳng, đồng đều trên toàn bộ mặt bàn mà không gây phản xạ lên màn hình.</p><h3>Quang học bất đối xứng chống chói</h3><p>Hệ thấu kính PMMA cắt góc 45° hướng toàn bộ quang thông xuống bề mặt làm việc, giữ chỉ số UGR dưới 16 ngay cả khi làm việc liên tục vào ban đêm.</p><ul><li>Chip LED toàn phổ Ra 97+, R9 &gt; 92 tái tạo chính xác màu vật liệu in.</li><li>Núm xoay cơ học tích hợp cảm biến độ sáng môi trường.</li><li>Cáp nguồn bọc dù USB-C PD 36W tháo rời gọn gàng.</li></ul>',
        categoryId: 'cat-luminaires',
        categoryName: isEn ? 'Architectural Lighting' : 'Chiếu sáng kiến trúc',
        price: 4850000,
        compareAtPrice: 5400000,
        inStock: true,
        stock: 18,
        status: 'active',
        thumbnail: '/images/product-lumen-bar.jpg',
        gallery: [
          '/images/product-lumen-bar.jpg',
          '/images/hero-studio-lighting.jpg',
          '/images/editorial-showroom-about.jpg',
        ],
        tags: ['CRI 97+', 'CNC Anodized', 'UGR < 16'],
        attributes: [
          {
            g: isEn ? 'Optics' : 'Quang học',
            k: isEn ? 'Color Rendering Index' : 'Chỉ số hoàn màu',
            v: 'Ra 97+ (R9 > 92)',
          },
          {
            g: isEn ? 'Optics' : 'Quang học',
            k: isEn ? 'Color Temperature' : 'Nhiệt độ màu',
            v: isEn ? '2700K – 5000K stepless' : '2700K – 5000K vô cấp',
          },
          {
            g: isEn ? 'Optics' : 'Quang học',
            k: isEn ? 'Peak Luminous Flux' : 'Quang thông tối đa',
            v: '950 lm',
          },
          {
            g: isEn ? 'Mechanics' : 'Cơ khí',
            k: isEn ? 'Chassis Material' : 'Vật liệu thân',
            v: '6063-T5 CNC Anodized Aluminum',
          },
          {
            g: isEn ? 'Mechanics' : 'Cơ khí',
            k: isEn ? 'Dimensions' : 'Kích thước',
            v: '520 × 44 × 430 mm',
          },
          {
            g: isEn ? 'Power' : 'Điện năng',
            k: isEn ? 'Power Draw' : 'Công suất tiêu thụ',
            v: '18 W (USB-C PD)',
          },
        ],
        options: [
          {
            title: isEn ? 'Finish' : 'Hoàn thiện',
            code: 'finish',
            values: isEn
              ? ['Graphite Anodized', 'Natural Silver', 'Architectural Bronze']
              : ['Xám Graphite', 'Bạc Nhôm', 'Đồng Trầm'],
          },
        ],
        variants: [
          {
            sku: 'TM-LM-01-GR',
            barcode: '8936000001015',
            label: isEn ? 'Graphite Anodized' : 'Xám Graphite Anodized',
            attributes: [
              { k: isEn ? 'Finish' : 'Hoàn thiện', v: 'Graphite' },
            ],
            price: 4850000,
            compareAtPrice: 5400000,
            inStock: true,
            stock: 10,
            thumbnail: '/images/product-lumen-bar.jpg',
          },
          {
            sku: 'TM-LM-01-SL',
            barcode: '8936000001016',
            label: isEn ? 'Natural Silver' : 'Bạc Nhôm Tự Nhiên',
            attributes: [
              { k: isEn ? 'Finish' : 'Hoàn thiện', v: 'Silver' },
            ],
            price: 4850000,
            compareAtPrice: 0,
            inStock: true,
            stock: 6,
            thumbnail: '/images/product-lumen-bar.jpg',
          },
          {
            sku: 'TM-LM-01-BZ',
            barcode: '8936000001017',
            label: isEn ? 'Architectural Bronze' : 'Đồng Trầm Architectural',
            attributes: [
              { k: isEn ? 'Finish' : 'Hoàn thiện', v: 'Bronze' },
            ],
            price: 5250000,
            compareAtPrice: 0,
            inStock: true,
            stock: 2,
            thumbnail: '/images/product-lumen-bar.jpg',
          },
        ],
        seo: {
          metaTitle: isEn
            ? 'Lumen Bar 01 Linear Task Lamp (CRI 97+)'
            : 'Đèn bàn tuyến tính Lumen Bar 01 (CRI 97+)',
          metaDescription: isEn
            ? 'CNC anodized aluminum body, Ra 97+ full-spectrum LED, stepless 2700K–5000K color temperature control.'
            : 'Thân nhôm CNC anodized nguyên khối, chỉ số hoàn màu Ra 97+, điều chỉnh nhiệt độ màu vô cấp 2700K–5000K.',
          keywords: ['linear desk lamp', 'CRI 97+', 'đèn bàn kiến trúc'],
        },
      },
      {
        id: 'prod-ws-02',
        sku: 'TM-WS-02',
        barcode: '8936000002011',
        uom: isEn ? 'unit' : 'cái',
        productType: 'variable',
        name: isEn
          ? 'Monolith Deck Aluminum Monitor Riser'
          : 'Kệ màn hình nhôm Monolith Deck',
        slug: 'ke-man-hinh-nhom-monolith-deck',
        description: isEn
          ? '<p>Monolith Deck elevates displays by an ergonomic 98 mm while opening a dual-tier merino-felt bay underneath for mechanical keyboards and audio interfaces.</p><ul><li>5 mm extruded 6061 aluminum deck with zero flex under dual 32-inch monitors.</li><li>Non-slip EPDM elastomer feet protect solid oak and stone surfaces.</li></ul>'
          : '<p>Monolith Deck nâng tầm nhìn màn hình thêm 98 mm chuẩn công thái học, đồng thời mở ra không gian lưu trữ hai tầng bên dưới cho bàn phím cơ và phụ kiện.</p><ul><li>Tấm nhôm ép đùn dày 5mm hoàn toàn không võng khi đặt màn hình 32 inch.</li><li>Chân đệm cao su EPDM chống trượt và bảo vệ bề mặt gỗ tự nhiên.</li></ul>',
        categoryId: 'cat-workspace',
        categoryName: isEn ? 'Workspace Systems' : 'Hệ thống bàn làm việc',
        price: 3290000,
        compareAtPrice: 0,
        inStock: true,
        stock: 14,
        status: 'active',
        thumbnail: '/images/product-monolith-deck.jpg',
        gallery: [
          '/images/product-monolith-deck.jpg',
          '/images/hero-studio-lighting.jpg',
        ],
        tags: ['25 kg Load', '6061 Aluminum'],
        attributes: [
          {
            g: isEn ? 'Mechanics' : 'Cơ khí',
            k: isEn ? 'Material' : 'Vật liệu',
            v: '6061 Anodized Aluminum + Merino Felt',
          },
          {
            g: isEn ? 'Mechanics' : 'Cơ khí',
            k: isEn ? 'Static Load' : 'Tải trọng tĩnh',
            v: '25 kg',
          },
          {
            g: isEn ? 'Dimensions' : 'Kích thước',
            k: isEn ? 'Elevation' : 'Chiều cao nâng',
            v: '98 mm',
          },
        ],
        options: [
          {
            title: isEn ? 'Width' : 'Kích thước',
            code: 'size',
            values: ['110 cm', '80 cm'],
          },
        ],
        variants: [
          {
            sku: 'TM-WS-02-110',
            barcode: '8936000002012',
            label: isEn ? '110 cm Wide (Dual Display)' : 'Bản rộng 110 cm (Màn hình kép)',
            attributes: [{ k: isEn ? 'Width' : 'Kích thước', v: '110 cm' }],
            price: 3290000,
            compareAtPrice: 0,
            inStock: true,
            stock: 8,
            thumbnail: '/images/product-monolith-deck.jpg',
          },
          {
            sku: 'TM-WS-02-080',
            barcode: '8936000002013',
            label: isEn ? '80 cm Compact (Single Display)' : 'Bản gọn 80 cm (Màn hình đơn)',
            attributes: [{ k: isEn ? 'Width' : 'Kích thước', v: '80 cm' }],
            price: 2650000,
            compareAtPrice: 0,
            inStock: true,
            stock: 6,
            thumbnail: '/images/product-monolith-deck.jpg',
          },
        ],
        seo: {
          metaTitle: isEn
            ? 'Monolith Deck Aluminum Monitor Riser'
            : 'Kệ màn hình nhôm Monolith Deck',
          metaDescription: isEn
            ? '5 mm extruded aluminum monitor shelf with integrated merino felt keyboard bay.'
            : 'Kệ nâng màn hình cấu trúc hộp nhôm định hình dày 5mm kết hợp khay chứa bàn phím gọn gàng.',
          keywords: ['monitor riser', 'monolith deck'],
        },
      },
      {
        id: 'prod-ac-03',
        sku: 'TM-AC-03',
        barcode: '8936000003018',
        uom: isEn ? '4-panel set' : 'bộ 4 tấm',
        productType: 'variable',
        name: isEn
          ? 'Atelier Fluted Acoustic Wall Panel'
          : 'Tấm tiêu âm hình học Atelier Panel',
        slug: 'tam-tieu-am-hinh-hoc-atelier-panel',
        description: isEn
          ? '<p>Atelier Panel tames mid-to-high frequency flutter echo in glass and concrete studios, achieving an ISO 354 certified NRC 0.85 absorption rating.</p>'
          : '<p>Atelier Panel giảm hiện tượng dội âm trung và cao tần trong phòng làm việc trần bê tông hoặc nhiều vách kính, đạt hệ số hấp thụ âm NRC 0.85.</p>',
        categoryId: 'cat-acoustics',
        categoryName: isEn ? 'Acoustic Panels' : 'Vật liệu tiêu âm',
        price: 2450000,
        compareAtPrice: 0,
        inStock: true,
        stock: 22,
        status: 'active',
        thumbnail: '/images/product-atelier-panel.jpg',
        gallery: ['/images/product-atelier-panel.jpg'],
        tags: ['NRC 0.85', 'Recycled PET'],
        attributes: [
          {
            g: isEn ? 'Acoustics' : 'Âm học',
            k: isEn ? 'Absorption NRC' : 'Hệ số NRC',
            v: '0.85 (ISO 354)',
          },
          {
            g: isEn ? 'Material' : 'Vật liệu',
            k: isEn ? 'Composition' : 'Thành phần',
            v: '65% Recycled PET Felt (2400 g/m²)',
          },
          {
            g: isEn ? 'Dimensions' : 'Kích thước',
            k: isEn ? 'Per Panel' : 'Mỗi tấm',
            v: '600 × 600 × 24 mm (Set of 4)',
          },
        ],
        options: [
          {
            title: isEn ? 'Tone' : 'Màu sợi',
            code: 'color',
            values: isEn
              ? ['Mineral Stone Gray', 'Muted Sage']
              : ['Xám Đá Khoáng', 'Xanh Rêu Xám'],
          },
        ],
        variants: [
          {
            sku: 'TM-AC-03-ST',
            barcode: '8936000003019',
            label: isEn ? 'Mineral Stone Gray' : 'Xám Đá Khoáng',
            attributes: [{ k: isEn ? 'Tone' : 'Màu sợi', v: 'Stone' }],
            price: 2450000,
            compareAtPrice: 0,
            inStock: true,
            stock: 15,
            thumbnail: '/images/product-atelier-panel.jpg',
          },
          {
            sku: 'TM-AC-03-SG',
            barcode: '8936000003020',
            label: isEn ? 'Muted Sage' : 'Xanh Rêu Xám',
            attributes: [{ k: isEn ? 'Tone' : 'Màu sợi', v: 'Sage' }],
            price: 2450000,
            compareAtPrice: 0,
            inStock: false,
            stock: 0,
            thumbnail: '/images/product-atelier-panel.jpg',
          },
        ],
        seo: {
          metaTitle: isEn
            ? 'Atelier Fluted Acoustic Wall Panel'
            : 'Tấm tiêu âm hình học Atelier Panel',
          metaDescription: isEn
            ? 'Set of 4 architectural linear acoustic wall panels with NRC 0.85 sound absorption.'
            : 'Bộ 4 tấm tiêu âm rãnh tuyến tính sợi PET tái chế 65%, đạt hệ số hấp thụ âm NRC 0.85.',
          keywords: ['acoustic panel', 'NRC 0.85'],
        },
      },
      {
        id: 'prod-hw-04',
        sku: 'TM-HW-04',
        barcode: '8936000004015',
        uom: isEn ? 'unit' : 'cái',
        productType: 'simple',
        name: isEn
          ? 'Axis Arm Pro Mechanical Monitor Arm'
          : 'Tay nâng màn hình cơ khí Axis Arm Pro',
        slug: 'tay-nang-man-hinh-axis-arm-pro',
        description: isEn
          ? '<p>Axis Arm Pro replaces conventional gas cylinders with a calibrated mechanical torsion spring, holding rock-steady tension beyond 50,000 articulation cycles.</p>'
          : '<p>Axis Arm Pro sử dụng cơ cấu lò xo xoắn cơ khí thay vì pít-tông khí nén thông thường, giữ ổn định độ căng sau hơn 50.000 chu kỳ nâng hạ.</p>',
        categoryId: 'cat-hardware',
        categoryName: isEn ? 'Precision Hardware' : 'Phần cứng chính xác',
        price: 3980000,
        compareAtPrice: 4350000,
        inStock: true,
        stock: 9,
        status: 'active',
        thumbnail: '/images/product-axis-arm.jpg',
        gallery: ['/images/product-axis-arm.jpg'],
        tags: ['VESA 75/100', '16 kg Load'],
        attributes: [
          {
            g: isEn ? 'Compatibility' : 'Tương thích',
            k: isEn ? 'Mount Standard' : 'Chuẩn ngàm',
            v: 'VESA 75×75 / 100×100 mm',
          },
          {
            g: isEn ? 'Load' : 'Tải trọng',
            k: isEn ? 'Supported Displays' : 'Màn hình hỗ trợ',
            v: '3 – 16 kg (up to 38 inch)',
          },
          {
            g: isEn ? 'Mechanics' : 'Cơ khí',
            k: isEn ? 'Cycle Endurance' : 'Độ bền khớp',
            v: '50,000 tested cycles',
          },
        ],
        options: [],
        variants: [],
        seo: {
          metaTitle: isEn
            ? 'Axis Arm Pro Mechanical Monitor Arm'
            : 'Tay nâng màn hình cơ khí Axis Arm Pro',
          metaDescription: isEn
            ? 'Die-cast aluminum monitor arm with mechanical torsion balance supporting up to 16 kg.'
            : 'Cánh tay màn hình hợp kim nhôm đúc áp lực, cơ cấu cân bằng lò xo cơ khí chịu tải 16 kg.',
          keywords: ['monitor arm', 'axis arm pro'],
        },
      },
      {
        id: 'prod-lm-05',
        sku: 'TM-LM-05',
        barcode: '8936000005012',
        uom: isEn ? 'set' : 'bộ',
        productType: 'simple',
        name: isEn
          ? 'Horizon 1200 Architectural Pendant'
          : 'Đèn thả tuyến tính Horizon 1200',
        slug: 'den-tha-tuyen-tinh-horizon-1200',
        description: isEn
          ? '<p>Horizon 1200 pairs 70% downward task illumination with 30% soft ceiling uplight and full DALI-2 architectural dimming integration.</p>'
          : '<p>Horizon 1200 kết hợp 70% ánh sáng chiếu xuống mặt bàn làm việc và 30% ánh sáng hắt trần dịu nhẹ, hỗ trợ điều khiển chuẩn DALI-2.</p>',
        categoryId: 'cat-luminaires',
        categoryName: isEn ? 'Architectural Lighting' : 'Chiếu sáng kiến trúc',
        price: 8900000,
        compareAtPrice: 0,
        inStock: true,
        stock: 5,
        status: 'active',
        thumbnail: '/images/editorial-showroom-about.jpg',
        gallery: ['/images/editorial-showroom-about.jpg'],
        tags: ['DALI-2', '1200 mm'],
        attributes: [
          {
            g: isEn ? 'Optics' : 'Quang học',
            k: isEn ? 'Distribution' : 'Phân bổ sáng',
            v: '70% Direct / 30% Indirect',
          },
          {
            g: isEn ? 'Control' : 'Điều khiển',
            k: isEn ? 'Protocol' : 'Giao thức',
            v: 'DALI-2 / Triac Dimming',
          },
          {
            g: isEn ? 'Dimensions' : 'Kích thước',
            k: isEn ? 'Bar Length' : 'Chiều dài thanh',
            v: '1200 mm',
          },
        ],
        options: [],
        variants: [],
        seo: {
          metaTitle: isEn
            ? 'Horizon 1200 Architectural Pendant'
            : 'Đèn thả tuyến tính Horizon 1200',
          metaDescription: isEn
            ? 'Bi-directional architectural linear pendant with DALI-2 control for studios and boardrooms.'
            : 'Đèn thả hai chiều phát sáng trực tiếp và gián tiếp chuẩn DALI-2 cho bàn họp kiến trúc.',
          keywords: ['linear pendant', 'DALI-2'],
        },
      },
      {
        id: 'prod-ws-06',
        sku: 'TM-WS-06',
        barcode: '8936000006019',
        uom: isEn ? 'unit' : 'cái',
        productType: 'simple',
        name: isEn
          ? 'Rail M1 Magnetic Cable Channel'
          : 'Khay quản lý cáp từ tính Rail M1',
        slug: 'khay-quan-ly-cap-tu-tinh-rail-m1',
        description: isEn
          ? '<p>Rail M1 conceals a 6-outlet power strip and GaN bricks behind a hinged matte steel tray with Neodymium cable anchors.</p>'
          : '<p>Rail M1 chứa gọn ổ cắm 6 lỗ và toàn bộ củ sạc công suất lớn với cửa lật bản lề mở nhanh khi cần cắm thêm thiết bị.</p>',
        categoryId: 'cat-workspace',
        categoryName: isEn ? 'Workspace Systems' : 'Hệ thống bàn làm việc',
        price: 1490000,
        compareAtPrice: 0,
        inStock: true,
        stock: 25,
        status: 'active',
        thumbnail: '/images/hero-studio-lighting.jpg',
        gallery: ['/images/hero-studio-lighting.jpg'],
        tags: ['Neodymium', '720 mm'],
        attributes: [
          {
            g: isEn ? 'Material' : 'Vật liệu',
            k: isEn ? 'Chassis' : 'Khung chính',
            v: '1.8 mm Matte Powder-Coated SPCC Steel',
          },
          {
            g: isEn ? 'Dimensions' : 'Kích thước',
            k: isEn ? 'Length' : 'Chiều dài',
            v: '720 mm',
          },
        ],
        options: [],
        variants: [],
        seo: {
          metaTitle: isEn
            ? 'Rail M1 Magnetic Cable Channel'
            : 'Khay quản lý cáp từ tính Rail M1',
          metaDescription: isEn
            ? 'Powder-coated steel under-desk cable tray with magnetic Neodymium routing modules.'
            : 'Thanh thép sơn tĩnh điện tích hợp mô-đun giữ dây nam châm Neodymium giúp giấu gọn bộ nguồn.',
          keywords: ['cable management', 'rail m1'],
        },
      },
      {
        id: 'prod-lm-07',
        sku: 'TM-LM-07',
        barcode: '8936000007016',
        uom: isEn ? 'set' : 'bộ',
        productType: 'simple',
        name: isEn
          ? 'Spot Micro 48V Magnetic Track Light'
          : 'Đèn rọi ray từ tính Spot Micro',
        slug: 'den-roi-ray-tu-tinh-spot-micro',
        description: isEn
          ? '<p>Configured per architectural lighting schedule. Contact our lighting engineers for IES photometric files and project volume pricing.</p>'
          : '<p>Sản phẩm phân phối theo cấu hình dự án và thiết kế chiếu sáng. Liên hệ đội ngũ kỹ thuật để nhận file IES và báo giá theo khối lượng.</p>',
        categoryId: 'cat-luminaires',
        categoryName: isEn ? 'Architectural Lighting' : 'Chiếu sáng kiến trúc',
        price: 0,
        compareAtPrice: 0,
        inStock: true,
        stock: 40,
        status: 'active',
        thumbnail: '/images/product-lumen-bar.jpg',
        gallery: ['/images/product-lumen-bar.jpg'],
        tags: ['Project', '48V DC'],
        attributes: [
          {
            g: isEn ? 'Optics' : 'Quang học',
            k: isEn ? 'Beam Angle' : 'Góc chiếu',
            v: '24° (15° / 36° optional)',
          },
          {
            g: isEn ? 'Electrical' : 'Điện áp',
            k: isEn ? 'Track System' : 'Hệ ray',
            v: '48V DC Touch-Safe',
          },
        ],
        options: [],
        variants: [],
        seo: {
          metaTitle: isEn
            ? 'Spot Micro 48V Magnetic Track Light'
            : 'Đèn rọi ray từ tính Spot Micro 48V',
          metaDescription: isEn
            ? '48V DC magnetic track spotlight with precision 24° beam optics for architectural display.'
            : 'Đèn rọi mô-đun 48V gắn ray từ tính, góc chiếu hẹp 24° tạo điểm nhấn vật liệu trưng bày.',
          keywords: ['track light', '48V'],
        },
      },
      {
        id: 'prod-ws-08',
        sku: 'TM-WS-08',
        barcode: '8936000008013',
        uom: isEn ? 'unit' : 'cái',
        productType: 'simple',
        name: isEn
          ? 'Folio Mat Vegetable-Tanned Desk Pad'
          : 'Tấm lót bàn da thực vật Folio Mat',
        slug: 'tam-lot-ban-da-thuc-vat-folio-mat',
        description: isEn
          ? '<p>Folio Mat features clean raw-cut edges without raised stitching, offering low-friction mouse glide and warm wrist support across long workdays.</p>'
          : '<p>Folio Mat hoàn thiện mép cắt thẳng không đường chỉ nổi, mang lại cảm giác di chuột mượt và bảo vệ cổ tay trong thời gian dài.</p>',
        categoryId: 'cat-workspace',
        categoryName: isEn ? 'Workspace Systems' : 'Hệ thống bàn làm việc',
        price: 1850000,
        compareAtPrice: 0,
        inStock: true,
        stock: 19,
        status: 'active',
        thumbnail: '/images/product-monolith-deck.jpg',
        gallery: ['/images/product-monolith-deck.jpg'],
        tags: ['Veg-Tan Leather', '900 × 400 mm'],
        attributes: [
          {
            g: isEn ? 'Material' : 'Vật liệu',
            k: isEn ? 'Surface' : 'Bề mặt',
            v: '2.2 mm Full-Grain Vegetable-Tanned Leather',
          },
          {
            g: isEn ? 'Dimensions' : 'Kích thước',
            k: isEn ? 'Standard' : 'Tiêu chuẩn',
            v: '900 × 400 mm',
          },
        ],
        options: [],
        variants: [],
        seo: {
          metaTitle: isEn
            ? 'Folio Mat Vegetable-Tanned Desk Pad'
            : 'Tấm lót bàn da thực vật Folio Mat',
          metaDescription: isEn
            ? 'Vegetable-tanned leather desk pad backed with non-slip compressed felt.'
            : 'Bề mặt da thuộc thảo mộc kết hợp lớp đế nỉ ép chống trượt, định vị vùng làm việc rõ ràng.',
          keywords: ['desk pad', 'leather mat'],
        },
      },
    ],
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

function buildPostsFixture(locale: 'vi' | 'en'): PublicPostsResponse {
  const isEn = locale === 'en';
  const parsed = parsePublicContract(PublicPostsResponseSchema, {
    locale,
    page: 1,
    limit: 20,
    total: 7,
    items: [
      {
        id: 'art-01',
        title: isEn
          ? 'Optical Standards for Modern Architectural Workspaces'
          : 'Tiêu chuẩn quang học cho bàn làm việc kiến trúc hiện đại',
        slug: 'kien-truc-anh-sang-ban-lam-viec',
        excerpt: isEn
          ? 'Why Ra 97+ color fidelity and UGR < 16 glare control govern visual stamina far more than raw wattage.'
          : 'Vì sao chỉ số hoàn màu Ra 97+ và độ chói UGR dưới 16 quyết định khả năng tập trung dài hạn hơn là công suất đèn.',
        body: isEn
          ? '<p>In architectural studio lighting, illuminance in lux tells only half the story. Spectral continuity and beam geometry determine how relaxed your eyes feel after eight hours of focused work.</p><h2 id="asymmetric-optics">1. Asymmetric 45° Beam Control</h2><p>Asymmetric PMMA lenses direct light onto paper drafts and keyboards while keeping zero specular reflection on matte or glossy displays.</p><h2 id="spectral-metrics">2. Recommended Studio Optical Benchmarks</h2><table><thead><tr><th>Metric</th><th>Standard Office</th><th>TM-Site Benchmark</th></tr></thead><tbody><tr><td>CRI (Ra)</td><td>80 – 85</td><td>97+ (R9 &gt; 92)</td></tr><tr><td>Glare Index (UGR)</td><td>&lt; 22</td><td>&lt; 16</td></tr><tr><td>Flicker Index</td><td>&lt; 5%</td><td>&lt; 0.2% (Constant Current)</td></tr></tbody></table><h2 id="color-temperature">3. Circadian Color Tuning</h2><p>Warm 3000K lighting eases evening visual transition, whereas crisp 4500K supports material sampling and technical drafting during daylight hours.</p><blockquote>The finest architectural light is the fixture you stop noticing — it simply reveals every surface with quiet honesty.</blockquote>'
          : '<p>Trong thiết kế không gian làm việc tinh gọn, ánh sáng thường bị đánh giá đơn thuần bằng độ sáng (lux). Tuy nhiên, chất lượng phổ ánh sáng và hướng phân bổ quang thông mới là hai yếu tố quyết định sự thoải mái của thị giác sau 8 giờ làm việc liên tục.</p><h2 id="quang-hoc-bat-doi-xung">1. Phân bổ ánh sáng bất đối xứng 45°</h2><p>Thấu kính PMMA bất đối xứng cắt tia sáng ở góc 45°, tập trung năng lượng xuống bàn phím và tài liệu giấy mà không chiếu trực tiếp vào mặt kính hiển thị.</p><h2 id="bang-thong-so-quang-hoc">2. Bảng đối chiếu chuẩn quang học Studio</h2><table><thead><tr><th>Chỉ số</th><th>Văn phòng tiêu chuẩn</th><th>Chuẩn TM-Site</th></tr></thead><tbody><tr><td>Chỉ số hoàn màu (Ra)</td><td>80 – 85</td><td>97+ (R9 &gt; 92)</td></tr><tr><td>Độ chói (UGR)</td><td>&lt; 22</td><td>&lt; 16</td></tr><tr><td>Độ nhấp nháy (Flicker)</td><td>&lt; 5%</td><td>&lt; 0.2% (Nguồn dòng phẳng)</td></tr></tbody></table><h2 id="nhiet-do-mau">3. Điều chỉnh nhiệt độ màu theo nhịp sinh học</h2><p>Mức 4500K hỗ trợ đối chiếu bản vẽ và mẫu vật liệu ban ngày, trong khi 2700K–3000K giúp giảm căng thẳng thị giác khi làm việc buổi tối.</p><blockquote>Ánh sáng tốt nhất là nguồn sáng bạn không còn phải để ý tới — nó chỉ đơn giản làm rõ vật thể trước mắt.</blockquote>',
        thumbnail: '/images/hero-studio-lighting.jpg',
        gallery: [
          '/images/hero-studio-lighting.jpg',
          '/images/product-lumen-bar.jpg',
        ],
        format: 'standard',
        tags: ['CRI 97+', 'UGR < 16', 'Optics'],
        category: isEn ? 'Optical Engineering' : 'Kỹ thuật ánh sáng',
        author: isEn ? 'TM Optical Lab' : 'Phòng Kỹ thuật Quang học TM',
        updatedAt: '2026-12-02T09:00:00.000Z',
      },
      {
        id: 'art-02',
        title: isEn
          ? 'Lookbook: Inside the District 1 Architectural Showroom'
          : 'Lookbook: Không gian trưng bày vật liệu & ánh sáng Quận 1',
        slug: 'lookbook-showroom-kien-truc-quan-1',
        excerpt: isEn
          ? 'A visual tour through oak plinths, raw concrete walls, CNC aluminum luminaires, and fluted acoustic chambers.'
          : 'Bộ ảnh thực tế kết hợp gỗ sồi tự nhiên, bê tông trần, hệ đèn nhôm CNC và mảng tường tiêu âm hình học tại showroom TM-Site.',
        body: isEn
          ? '<p>Every product in our catalog can be experienced under calibrated natural and artificial light at our Ho Chi Minh City showroom. Click any frame in the gallery above to inspect finishes at full resolution.</p><p>Material pairings focus on low-sheen mineral stone, brushed 6061 aluminum, and recycled acoustic felt that age gracefully under daily studio use.</p>'
          : '<p>Toàn bộ thiết bị trong danh mục đều được trưng bày trong điều kiện ánh sáng tự nhiên kết hợp quang phổ chuẩn tại showroom TP. Hồ Chí Minh. Nhấn vào từng khung hình trong thư viện ảnh để quan sát chi tiết bề mặt vật liệu.</p><p>Cách phối hợp đá travertine mờ, nhôm phay CNC và nỉ tiêu âm tái chế tạo nên bầu không khí tĩnh tại, tập trung cho công việc sáng tạo.</p>',
        thumbnail: '/images/editorial-showroom-about.jpg',
        gallery: [
          '/images/editorial-showroom-about.jpg',
          '/images/hero-studio-lighting.jpg',
          '/images/product-lumen-bar.jpg',
          '/images/product-monolith-deck.jpg',
          '/images/product-atelier-panel.jpg',
          '/images/product-axis-arm.jpg',
        ],
        format: 'gallery',
        tags: ['Lookbook', 'Showroom', 'Materials'],
        category: isEn ? 'Photo Lookbook' : 'Bộ sưu tập ảnh',
        author: isEn ? 'TM-Site Editorial' : 'Ban Biên tập TM-Site',
        updatedAt: '2026-12-04T09:00:00.000Z',
      },
      {
        id: 'art-03',
        title: isEn
          ? 'Video Briefing: Calibrating Mechanical Torsion on Axis Arm Pro'
          : 'Video kỹ thuật: Cân chỉnh lò xo xoắn cơ khí Axis Arm Pro',
        slug: 'video-can-chinh-tay-nang-axis-arm-pro',
        excerpt: isEn
          ? 'Chapter-by-chapter walkthrough of display mounting, VESA torque adjustment, and hidden cable routing for 32–38 inch monitors.'
          : 'Phân đoạn trực quan cách lắp ngàm kẹp bàn, cân chỉnh mô-men xoắn VESA và đi dây ẩn cho màn hình 32–38 inch.',
        body: isEn
          ? '<p>Unlike pneumatic gas pistons that gradually lose pressure over 18 months, the Axis Arm Pro torsion core maintains identical counter-balance force across decades of studio adjustments.</p><h3>Key Torque Calibration Notes</h3><ul><li>Always mount the display first before tightening the main hex tension bolt.</li><li>Turn clockwise (+) for heavier 32–38 inch ultrawide displays up to 16 kg.</li><li>Leave 12 cm of slack near the pivot elbow so 90° portrait rotation remains effortless.</li></ul>'
          : '<p>Khác với pít-tông khí nén dễ suy giảm áp suất sau 18 tháng, lõi lò xo xoắn cơ khí trên Axis Arm Pro duy trì lực cân bằng ổn định xuyên suốt hàng chục nghìn chu kỳ điều chỉnh.</p><h3>Lưu ý cân chỉnh lực nâng</h3><ul><li>Luôn gắn màn hình hoàn chỉnh vào ngàm VESA trước khi siết ốc chỉnh lực.</li><li>Xoay theo chiều kim đồng hồ (+) khi sử dụng màn hình 32–38 inch nặng tới 16 kg.</li><li>Chừa khoảng dư cáp 12 cm tại khớp khuỷu để xoay dọc 90° mượt mà.</li></ul>',
        thumbnail: '/images/product-axis-arm.jpg',
        gallery: ['/images/product-axis-arm.jpg'],
        format: 'video',
        tags: ['Video', 'Axis Arm Pro', 'Ergonomics'],
        category: isEn ? 'Technical Video' : 'Video kỹ thuật',
        author: isEn ? 'TM Hardware Lab' : 'Phòng Cơ khí TM',
        updatedAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 'art-04',
        title: isEn
          ? 'Step-by-Step Guide: Acoustic Treatment for Glass & Concrete Studios'
          : 'Hướng dẫn từng bước: Xử lý tiêu âm NRC 0.85 cho phòng vách kính',
        slug: 'can-bang-am-hoc-phong-lam-viec-nho',
        excerpt: isEn
          ? 'Interactive 5-step checklist to calculate surface coverage, locate first-reflection points, and mount Atelier Panels cleanly.'
          : 'Danh sách 5 bước thực hành tính diện tích phủ tiêu âm, xác định điểm phản xạ bậc nhất và lắp đặt tấm Atelier Panel chuẩn xác.',
        body: isEn
          ? '<p>Modern studios favor glass partitions, polished concrete floors, and exposed ceilings. Treating just 20–25% of first-reflection wall area with NRC 0.85 fluted panels drops reverberation time (RT60) from 1.2s down to a crisp 0.45s.</p><h3>Coverage Quick Formula</h3><p>Multiply your room floor area (m²) by 0.22 to estimate the recommended Atelier Panel surface area. One box covers 1.44 m² (four 600 × 600 mm tiles).</p>'
          : '<p>Phòng làm việc hiện đại chuộng vách kính, sàn bê tông mài và trần phẳng. Chỉ cần bố trí mô-đun tiêu âm NRC 0.85 tại 20–25% diện tích tường phản xạ bậc nhất, thời gian vang RT60 có thể giảm từ 1.2 giây xuống dưới 0.45 giây.</p><h3>Công thức tính nhanh số lượng</h3><p>Lấy diện tích sàn (m²) nhân 0.22 để ước lượng diện tích mảng tiêu âm tối ưu. Mỗi bộ 4 tấm 600 × 600 mm phủ chính xác 1.44 m².</p>',
        thumbnail: '/images/product-atelier-panel.jpg',
        gallery: ['/images/product-atelier-panel.jpg'],
        format: 'dynamic',
        tags: ['Acoustics', 'NRC 0.85', 'DIY Guide'],
        category: isEn ? 'Installation Guide' : 'Hướng dẫn lắp đặt',
        author: isEn ? 'TM Acoustic Engineering' : 'Phòng Nghiên cứu Vật liệu TM',
        updatedAt: '2026-11-28T09:00:00.000Z',
      },
      {
        id: 'art-05',
        title: isEn
          ? 'Design Manifesto: Quiet Hardware That Outlives Upgrade Cycles'
          : 'Góc nhìn thiết kế: Phần cứng bền bỉ vượt qua vòng đời nâng cấp',
        slug: 'ranh-gioi-kien-truc-tm-admin-va-tm-site',
        excerpt: isEn
          ? 'Why modular aluminum extrusions, serviceable fasteners, and transparent open specifications define our product philosophy.'
          : 'Vì sao nhôm định hình mô-đun, ốc vít chuẩn công nghiệp dễ bảo trì và minh bạch thông số là nền tảng của mọi sản phẩm TM-Site.',
        body: isEn
          ? '<p>Every desk lamp, monitor riser, and hardware joint we ship is assembled with standard metric hex fasteners rather than irreversible adhesives. When a studio grows or relocates, components disassemble cleanly and move with you.</p><p>On the digital storefront side, TM-Site connects directly to <code>@tuanmjnh/tm-admin-contracts@0.2.0</code> and <code>@tuanmjnh/tm-core@0.6.0</code> so published pricing, SKUs, and technical datasheets remain 100% faithful to our master catalog.</p>'
          : '<p>Mọi chiếc đèn bàn, kệ màn hình hay khớp cơ khí rời xưởng đều sử dụng ốc lục giác chuẩn hệ mét thay vì keo dán cố định. Khi không gian làm việc mở rộng hoặc chuyển địa điểm, toàn bộ thiết bị đều tháo lắp gọn gàng và tiếp tục đồng hành nhiều năm.</p><p>Ở nền tảng số, TM-Site kết nối trực tiếp bộ hợp đồng <code>@tuanmjnh/tm-admin-contracts@0.2.0</code> và <code>@tuanmjnh/tm-core@0.6.0</code> giúp thông số kỹ thuật, mã SKU và bài viết xuất bản luôn đồng bộ minh bạch.</p>',
        thumbnail: '/images/product-monolith-deck.jpg',
        gallery: ['/images/product-monolith-deck.jpg'],
        format: 'quote',
        tags: ['Design', 'Sustainability', 'Architecture'],
        category: isEn ? 'Design Perspective' : 'Góc nhìn thiết kế',
        author: 'Minh Tuan · Principal Industrial Designer',
        updatedAt: '2026-12-06T08:00:00.000Z',
      },
      {
        id: 'art-06',
        title: isEn
          ? 'Audio Briefing: Designing Quiet Studios Below 32 dBA'
          : 'Podcast kỹ thuật: Thiết kế phòng làm việc yên tĩnh dưới 32 dBA',
        slug: 'audio-thiet-ke-phong-lam-viec-duoi-32-dba',
        excerpt: isEn
          ? 'A 14-minute studio conversation on acoustic absorption, desk isolation, and glare-free circadian lighting.'
          : 'Cuộc trò chuyện 14 phút cùng kỹ sư âm học về kiểm soát tiếng vang, giảm rung bàn làm việc và ánh sáng bảo vệ mắt.',
        body: isEn
          ? '<p>Listen through our chaptered acoustic briefing covering reverberation decay targets (RT60 &lt; 0.45s), recycled PET felt density, and passive luminaire cooling with zero fan noise.</p><h3>Key Episode Notes</h3><ul><li>00:00 — Measuring ambient floor noise in glass-wall studios.</li><li>04:20 — Balancing absorption vs. diffusion with fluted PET geometry.</li><li>09:15 — Eliminating high-frequency LED driver hum.</li></ul>'
          : '<p>Cùng lắng nghe bản trao đổi chuyên sâu về tiêu chuẩn thời gian vang RT60 dưới 0.45 giây, mật độ sợi PET tái chế và bộ nguồn LED tản nhiệt thụ động không tiếng ồn.</p><h3>Nội dung chính trong tập</h3><ul><li>00:00 — Cách đo độ ồn nền thực tế trong phòng vách kính.</li><li>04:20 — Cân bằng hấp thụ âm và tán âm bằng rãnh dọc.</li><li>09:15 — Loại bỏ tiếng rít tần số cao ở bộ nguồn đèn bàn.</li></ul>',
        thumbnail: '/images/product-atelier-panel.jpg',
        gallery: ['/images/product-atelier-panel.jpg'],
        format: 'audio',
        tags: ['Audio', 'Acoustics', '32 dBA'],
        category: isEn ? 'Audio Briefing' : 'Âm thanh / Podcast',
        author: isEn ? 'TM Acoustic Lab' : 'Phòng Âm học TM',
        updatedAt: '2026-12-05T09:00:00.000Z',
      },
      {
        id: 'art-07',
        title: isEn
          ? 'Reference Library: ISO 354 Acoustics & IES LM-79 Optical Standards'
          : 'Tài liệu tham chiếu: Tiêu chuẩn tiêu âm ISO 354 & Quang học IES LM-79',
        slug: 'tai-lieu-tham-chieu-iso-354-ies-lm-79',
        excerpt: isEn
          ? 'Direct technical reference guide linking architects to verified laboratory testing standards used across TM-Site fixtures.'
          : 'Tổng hợp đường dẫn tiêu chuẩn đo kiểm phòng thí nghiệm ISO 354 và IES LM-79 áp dụng cho toàn bộ thiết bị TM-Site.',
        body: isEn
          ? '<p>Architects and MEP lighting consultants can verify our laboratory measurement methodologies via the official specification catalog: <a href="/products">Explore TM-Site Technical Catalog</a>.</p><p>All photometric files (IES/LDT) and acoustic absorption charts are available on request through our <a href="/contact">project consultation desk</a>.</p>'
          : '<p>Kiến trúc sư và đơn vị tư vấn chiếu sáng có thể đối chiếu quy trình đo kiểm quang phổ và tiêu âm trực tiếp tại danh mục kỹ thuật: <a href="/products">Xem Danh mục Kỹ thuật TM-Site</a>.</p><p>Toàn bộ tệp quang trắc IES/LDT và biểu đồ hấp thụ âm theo tần số luôn sẵn sàng qua <a href="/contact">bộ phận tư vấn dự án</a>.</p>',
        thumbnail: '/images/hero-studio-lighting.jpg',
        gallery: ['/images/hero-studio-lighting.jpg'],
        format: 'link',
        tags: ['ISO 354', 'IES LM-79', 'Reference'],
        category: isEn ? 'External Reference' : 'Tài liệu liên kết',
        author: isEn ? 'TM Engineering Standards' : 'Ban Tiêu chuẩn Kỹ thuật TM',
        updatedAt: '2026-12-06T10:00:00.000Z',
      },
    ],
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

function buildPagesFixture(locale: 'vi' | 'en'): PublicPagesResponse {
  const isEn = locale === 'en';
  const parsed = parsePublicContract(PublicPagesResponseSchema, {
    locale,
    total: 2,
    items: [
      {
        id: 'page-warranty',
        title: isEn
          ? 'Warranty & Technical Support Policy'
          : 'Chính sách bảo hành & hỗ trợ kỹ thuật',
        slug: 'chinh-sach-bao-hanh',
        body: isEn
          ? '<p>All lighting fixtures and CNC precision hardware carry a 24-month official warranty tracked by product SKU and serial QR code across TM-Admin and TM-Site.</p><h2>1. Warranty Coverage Period</h2><p>Architectural luminaires (LED modules, constant-current drivers), mechanical monitor arms, and anodized aluminum structures are covered for 24 months from the verified delivery date.</p><h2>2. 14-Day Hardware Exchange</h2><p>Within 14 calendar days of receiving your order, manufacturing defects, color variance outside Ra 97+ tolerance, or mechanical torsion faults qualify for immediate 1-for-1 unit replacement.</p><h2>3. Claim Procedure & QR Verification</h2><p>Present your order code or scan the product QR sticker at any TM-Site service desk or submit your request through the online consultation form for 24-hour engineering turnaround.</p>'
          : '<p>Toàn bộ thiết bị chiếu sáng kiến trúc và cơ khí chính xác được bảo hành 24 tháng theo mã sản phẩm (SKU) và mã QR định danh đồng bộ trên hệ thống TM-Admin.</p><h2>1. Thời hạn & phạm vi bảo hành</h2><p>Các dòng đèn bàn tuyến tính, bộ nguồn LED dòng phẳng, tay nâng lò xo cơ khí và khung nhôm CNC được bảo hành chính hãng 24 tháng kể từ ngày bàn giao ghi nhận trên đơn hàng.</p><h2>2. Chính sách đổi mới trong 14 ngày</h2><p>Trong vòng 14 ngày đầu sử dụng, nếu phát sinh lỗi kỹ thuật từ nhà sản xuất hoặc sai lệch thông số quang học/cơ khí, khách hàng được đổi mới sản phẩm tương đương miễn phí.</p><h2>3. Quy trình tiếp nhận qua mã QR & hỗ trợ dự án</h2><p>Chỉ cần cung cấp mã đơn hàng hoặc quét tem QR trên thân thiết bị và gửi qua trang Liên hệ, đội ngũ kỹ thuật sẽ phản hồi phương án xử lý trong vòng 24 giờ làm việc.</p>',
        template: 'policy',
        showInSitemap: true,
        seo: {
          title: isEn ? 'Warranty Policy' : 'Chính sách bảo hành',
          description: isEn
            ? 'Official 24-month warranty, 14-day hardware exchange, and QR verification support policy from TM-Site.'
            : 'Quy định bảo hành chính hãng 24 tháng, đổi mới 14 ngày và hỗ trợ kỹ thuật theo mã SKU/QR từ TM-Site.',
        },
        updatedAt: '2026-12-01T08:00:00.000Z',
      },
      {
        id: 'page-shipping',
        title: isEn
          ? 'Nationwide Delivery & Installation Guide'
          : 'Chính sách vận chuyển & lắp đặt toàn quốc',
        slug: 'chinh-sach-van-chuyen',
        body: isEn
          ? '<p>TM-Site coordinates direct studio dispatch from Ho Chi Minh City to all 63 provinces with shock-proof double-walled packaging.</p><h2>1. Complimentary Shipping Threshold</h2><p>Orders totaling 3,000,000 VND or more after discounts receive complimentary standard nationwide delivery.</p><h2>2. Same-Day Urban Courier & Project Scheduling</h2><p>Inner-city District 1–7 orders placed before 15:00 qualify for same-day courier handoff or scheduled showroom pickup.</p>'
          : '<p>TM-Site điều phối giao nhận trực tiếp từ kho trung tâm TP. Hồ Chí Minh tới toàn quốc với quy cách đóng gói chống sốc hai lớp chuyên dụng cho thiết bị quang học.</p><h2>1. Điều kiện miễn phí vận chuyển</h2><p>Đơn hàng có giá trị thanh toán từ 3.000.000 ₫ trở lên được miễn phí vận chuyển tiêu chuẩn toàn quốc.</p><h2>2. Giao hỏa tốc nội thành & nhận tại showroom</h2><p>Đơn đặt trước 15:00 trong ngày tại khu vực nội thành TP. HCM hỗ trợ giao hỏa tốc trong 2–4 giờ hoặc hẹn giờ nhận trực tiếp tại showroom.</p>',
        template: 'policy',
        showInSitemap: true,
        seo: {
          title: isEn ? 'Shipping & Delivery' : 'Vận chuyển & Giao nhận',
          description: isEn
            ? 'Shipping fees, complimentary delivery threshold, and scheduled studio pickup details.'
            : 'Thông tin biểu phí vận chuyển, ưu đãi miễn phí giao hàng từ 3.000.000 ₫ và nhận hàng tại showroom.',
        },
        updatedAt: '2026-12-03T08:00:00.000Z',
      },
    ],
  });
  assertNoPrivatePublicFields(parsed);
  return parsed;
}

const FIXTURE_REDIRECTS_V1: PublicRedirectListResponse = parsePublicContract(
  PublicRedirectListResponseSchema,
  {
    total: 1,
    items: [
      {
        fromPath: '/catalog',
        toPath: '/products',
        statusCode: 301,
        matchType: 'exact',
      },
    ],
  }
);

const CACHE_BOOTSTRAP: Record<'vi' | 'en', PublicBootstrapResponse> = {
  vi: buildBootstrapFixture('vi'),
  en: buildBootstrapFixture('en'),
};
const CACHE_BRANDING: Record<'vi' | 'en', PublicBrandingResponse> = {
  vi: buildBrandingFixture('vi'),
  en: buildBrandingFixture('en'),
};
const CACHE_PRODUCTS: Record<'vi' | 'en', PublicProductsResponse> = {
  vi: buildProductsFixture('vi'),
  en: buildProductsFixture('en'),
};
const CACHE_POSTS: Record<'vi' | 'en', PublicPostsResponse> = {
  vi: buildPostsFixture('vi'),
  en: buildPostsFixture('en'),
};
const CACHE_PAGES: Record<'vi' | 'en', PublicPagesResponse> = {
  vi: buildPagesFixture('vi'),
  en: buildPagesFixture('en'),
};

export function getFixtureBootstrapV1(
  locale: 'vi' | 'en' = 'vi'
): PublicBootstrapResponse {
  return CACHE_BOOTSTRAP[locale] ?? CACHE_BOOTSTRAP.vi;
}

export function getFixtureBrandingV1(
  locale: 'vi' | 'en' = 'vi'
): PublicBrandingResponse {
  return CACHE_BRANDING[locale] ?? CACHE_BRANDING.vi;
}

export function getFixtureProductsV1(
  locale: 'vi' | 'en' = 'vi'
): PublicProductsResponse {
  return CACHE_PRODUCTS[locale] ?? CACHE_PRODUCTS.vi;
}

export function getFixturePostsV1(
  locale: 'vi' | 'en' = 'vi'
): PublicPostsResponse {
  return CACHE_POSTS[locale] ?? CACHE_POSTS.vi;
}

export function getFixturePagesV1(
  locale: 'vi' | 'en' = 'vi'
): PublicPagesResponse {
  return CACHE_PAGES[locale] ?? CACHE_PAGES.vi;
}

export function getFixtureRedirectsV1(): PublicRedirectListResponse {
  return FIXTURE_REDIRECTS_V1;
}
