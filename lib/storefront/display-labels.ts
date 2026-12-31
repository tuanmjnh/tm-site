export type DisplayLocale = 'vi' | 'en';

interface LocalizedLabel {
  vi: string;
  en: string;
}

const ATTRIBUTE_GROUP_LABELS: Record<string, LocalizedLabel> = {
  general: { vi: 'Thông tin chung', en: 'General' },
  policy: { vi: 'Chính sách & Bảo hành', en: 'Policy & Warranty' },
  technical: { vi: 'Thông số kỹ thuật', en: 'Technical specifications' },
  specs: { vi: 'Thông số kỹ thuật', en: 'Specifications' },
  specifications: { vi: 'Thông số kỹ thuật', en: 'Specifications' },
  dimensions: { vi: 'Kích thước & Trọng lượng', en: 'Dimensions & Weight' },
  physical: { vi: 'Đặc tính vật lý', en: 'Physical details' },
  display: { vi: 'Màn hình & Hiển thị', en: 'Display' },
  performance: { vi: 'Hiệu năng', en: 'Performance' },
  connectivity: { vi: 'Kết nối', en: 'Connectivity' },
  battery: { vi: 'Pin & Nguồn điện', en: 'Battery & Power' },
  power: { vi: 'Nguồn điện', en: 'Power' },
  warranty: { vi: 'Bảo hành', en: 'Warranty' },
  origin: { vi: 'Xuất xứ', en: 'Origin' },
  material: { vi: 'Chất liệu', en: 'Material' },
  materials: { vi: 'Chất liệu', en: 'Materials' },
  packaging: { vi: 'Đóng gói', en: 'Packaging' },
  features: { vi: 'Tính năng nổi bật', en: 'Key features' },
  audio: { vi: 'Âm thanh', en: 'Audio' },
  camera: { vi: 'Camera', en: 'Camera' },
  storage: { vi: 'Bộ nhớ & Lưu trữ', en: 'Storage' },
  memory: { vi: 'Bộ nhớ', en: 'Memory' },
  other: { vi: 'Thông tin khác', en: 'Other details' },
  misc: { vi: 'Thông tin khác', en: 'Other details' },
};

const ATTRIBUTE_KEY_LABELS: Record<string, LocalizedLabel> = {
  material: { vi: 'Chất liệu', en: 'Material' },
  materials: { vi: 'Chất liệu', en: 'Materials' },
  warranty: { vi: 'Bảo hành', en: 'Warranty' },
  warranty_period: { vi: 'Thời hạn bảo hành', en: 'Warranty period' },
  color: { vi: 'Màu sắc', en: 'Color' },
  colour: { vi: 'Màu sắc', en: 'Color' },
  size: { vi: 'Kích cỡ', en: 'Size' },
  dimensions: { vi: 'Kích thước', en: 'Dimensions' },
  dimension: { vi: 'Kích thước', en: 'Dimensions' },
  weight: { vi: 'Trọng lượng', en: 'Weight' },
  brand: { vi: 'Thương hiệu', en: 'Brand' },
  origin: { vi: 'Xuất xứ', en: 'Origin' },
  power: { vi: 'Công suất', en: 'Power' },
  voltage: { vi: 'Điện áp', en: 'Voltage' },
  wattage: { vi: 'Công suất', en: 'Wattage' },
  capacity: { vi: 'Dung tích / Dung lượng', en: 'Capacity' },
  connectivity: { vi: 'Kết nối', en: 'Connectivity' },
  connection: { vi: 'Kết nối', en: 'Connection' },
  battery: { vi: 'Pin', en: 'Battery' },
  chip: { vi: 'Vi xử lý', en: 'Chipset' },
  processor: { vi: 'Bộ xử lý', en: 'Processor' },
  cpu: { vi: 'CPU', en: 'CPU' },
  ram: { vi: 'RAM', en: 'RAM' },
  storage: { vi: 'Bộ nhớ trong', en: 'Storage' },
  screen: { vi: 'Màn hình', en: 'Screen' },
  display: { vi: 'Màn hình', en: 'Display' },
  resolution: { vi: 'Độ phân giải', en: 'Resolution' },
  refresh_rate: { vi: 'Tần số quét', en: 'Refresh rate' },
  port: { vi: 'Cổng kết nối', en: 'Port' },
  ports: { vi: 'Cổng kết nối', en: 'Ports' },
  switch: { vi: 'Loại switch', en: 'Switch' },
  layout: { vi: 'Bố cục phím', en: 'Layout' },
  style: { vi: 'Kiểu dáng', en: 'Style' },
  pattern: { vi: 'Họa tiết', en: 'Pattern' },
  fit: { vi: 'Phom dáng', en: 'Fit' },
  gender: { vi: 'Giới tính', en: 'Gender' },
  season: { vi: 'Mùa', en: 'Season' },
  care: { vi: 'Hướng dẫn bảo quản', en: 'Care instructions' },
  usage: { vi: 'Mục đích sử dụng', en: 'Usage' },
  model: { vi: 'Mã model', en: 'Model' },
  sku: { vi: 'SKU', en: 'SKU' },
  barcode: { vi: 'Mã vạch', en: 'Barcode' },
  uom: { vi: 'Đơn vị tính', en: 'Unit' },
  unit: { vi: 'Đơn vị tính', en: 'Unit' },
  condition: { vi: 'Tình trạng', en: 'Condition' },
  certification: { vi: 'Chứng nhận', en: 'Certification' },
  certifications: { vi: 'Chứng nhận', en: 'Certifications' },
  compatibility: { vi: 'Tương thích', en: 'Compatibility' },
  color_temperature: { vi: 'Nhiệt độ màu', en: 'Color temperature' },
  cri: { vi: 'Chỉ số hoàn màu (CRI)', en: 'Color rendering (CRI)' },
  lumen: { vi: 'Quang thông', en: 'Brightness' },
  lumens: { vi: 'Quang thông', en: 'Brightness' },
  ip_rating: { vi: 'Chuẩn kháng nước/bụi', en: 'IP rating' },
  waterproof: { vi: 'Kháng nước', en: 'Water resistance' },
  noise_level: { vi: 'Độ ồn', en: 'Noise level' },
  frequency: { vi: 'Tần số đáp ứng', en: 'Frequency response' },
  impedance: { vi: 'Trở kháng', en: 'Impedance' },
  cable_length: { vi: 'Chiều dài dây', en: 'Cable length' },
  package_contents: { vi: 'Phụ kiện đi kèm', en: 'In the box' },
  included: { vi: 'Phụ kiện đi kèm', en: 'Included' },
  release_year: { vi: 'Năm ra mắt', en: 'Release year' },
  finish: { vi: 'Bề mặt hoàn thiện', en: 'Finish' },
  coating: { vi: 'Lớp phủ', en: 'Coating' },
  màu_sắc: { vi: 'Màu sắc', en: 'Color' },
  kích_cỡ: { vi: 'Kích cỡ', en: 'Size' },
  kích_thước: { vi: 'Kích thước', en: 'Dimensions' },
  chất_liệu: { vi: 'Chất liệu', en: 'Material' },
  bảo_hành: { vi: 'Bảo hành', en: 'Warranty' },
  xuất_xứ: { vi: 'Xuất xứ', en: 'Origin' },
  thương_hiệu: { vi: 'Thương hiệu', en: 'Brand' },
  trọng_lượng: { vi: 'Trọng lượng', en: 'Weight' },
  switch_bàn_phím: { vi: 'Switch bàn phím', en: 'Keyboard Switch' },
};

const OPTION_VALUE_LABELS: Record<string, LocalizedLabel> = {
  black: { vi: 'Đen', en: 'Black' },
  'matte-black': { vi: 'Đen nhám', en: 'Matte Black' },
  white: { vi: 'Trắng', en: 'White' },
  silver: { vi: 'Bạc', en: 'Silver' },
  gold: { vi: 'Vàng', en: 'Gold' },
  'rose-gold': { vi: 'Vàng hồng', en: 'Rose Gold' },
  gray: { vi: 'Xám', en: 'Gray' },
  grey: { vi: 'Xám', en: 'Gray' },
  'space-gray': { vi: 'Xám không gian', en: 'Space Gray' },
  'space-grey': { vi: 'Xám không gian', en: 'Space Gray' },
  midnight: { vi: 'Xanh đen', en: 'Midnight' },
  starlight: { vi: 'Ánh sao', en: 'Starlight' },
  charcoal: { vi: 'Xám than', en: 'Charcoal' },
  red: { vi: 'Đỏ', en: 'Red' },
  blue: { vi: 'Xanh dương', en: 'Blue' },
  navy: { vi: 'Xanh navy', en: 'Navy' },
  sky: { vi: 'Xanh da trời', en: 'Sky Blue' },
  green: { vi: 'Xanh lá', en: 'Green' },
  olive: { vi: 'Xanh rêu', en: 'Olive' },
  yellow: { vi: 'Vàng', en: 'Yellow' },
  orange: { vi: 'Cam', en: 'Orange' },
  purple: { vi: 'Tím', en: 'Purple' },
  pink: { vi: 'Hồng', en: 'Pink' },
  brown: { vi: 'Nâu', en: 'Brown' },
  beige: { vi: 'Be', en: 'Beige' },
  cream: { vi: 'Kem', en: 'Cream' },
  walnut: { vi: 'Gỗ óc chó', en: 'Walnut' },
  oak: { vi: 'Gỗ sồi', en: 'Oak' },
  transparent: { vi: 'Trong suốt', en: 'Transparent' },
  clear: { vi: 'Trong suốt', en: 'Clear' },
  natural: { vi: 'Tự nhiên', en: 'Natural' },
  xs: { vi: 'XS', en: 'XS' },
  s: { vi: 'S', en: 'S' },
  m: { vi: 'M', en: 'M' },
  l: { vi: 'L', en: 'L' },
  xl: { vi: 'XL', en: 'XL' },
  xxl: { vi: 'XXL', en: 'XXL' },
  '2xl': { vi: '2XL', en: '2XL' },
  '3xl': { vi: '3XL', en: '3XL' },
  freesize: { vi: 'Freesize', en: 'One size' },
  'one-size': { vi: 'Freesize', en: 'One size' },
  'nhôm-cnc': { vi: 'Nhôm CNC', en: 'CNC Aluminum' },
  'gỗ-tự-nhiên': { vi: 'Gỗ tự nhiên', en: 'Solid Wood' },
  'hữu-cơ': { vi: 'Hữu cơ', en: 'Organic' },
  '6-tháng': { vi: '6 tháng', en: '6 months' },
  '12-tháng': { vi: '12 tháng', en: '12 months' },
  '12-tháng-(imei)': { vi: '12 tháng (IMEI)', en: '12 months (IMEI)' },
  '24-tháng': { vi: '24 tháng', en: '24 months' },
  '36-tháng': { vi: '36 tháng', en: '36 months' },
};

const PRODUCT_TAG_LABELS: Record<string, LocalizedLabel> = {
  imei: { vi: 'Bảo hành IMEI', en: 'IMEI warranty' },
  cotton: { vi: 'Chất liệu Cotton', en: 'Cotton' },
  desk: { vi: 'Bàn làm việc', en: 'Desk' },
  automotive: { vi: 'Ô tô & Xe máy', en: 'Automotive' },
  coffee: { vi: 'Cà phê & Pha chế', en: 'Coffee' },
  travel: { vi: 'Du lịch', en: 'Travel' },
  discount: { vi: 'Ưu đãi giá', en: 'Discount' },
  outerwear: { vi: 'Áo khoác', en: 'Outerwear' },
  stationery: { vi: 'Văn phòng phẩm', en: 'Stationery' },
  beauty: { vi: 'Làm đẹp', en: 'Beauty' },
  sports: { vi: 'Thể thao', en: 'Sports' },
  pet: { vi: 'Thú cưng', en: 'Pet care' },
  'new-arrival': { vi: 'Hàng mới về', en: 'New arrival' },
  new: { vi: 'Mới', en: 'New' },
  monitor: { vi: 'Màn hình', en: 'Monitor' },
  lighting: { vi: 'Chiếu sáng', en: 'Lighting' },
  keyboard: { vi: 'Bàn phím', en: 'Keyboard' },
  stem: { vi: 'Giáo dục STEM', en: 'STEM' },
  bestseller: { vi: 'Bán chạy', en: 'Bestseller' },
  'best-seller': { vi: 'Bán chạy', en: 'Bestseller' },
  featured: { vi: 'Nổi bật', en: 'Featured' },
  sale: { vi: 'Giảm giá', en: 'Sale' },
  hot: { vi: 'Xu hướng', en: 'Trending' },
  limited: { vi: 'Giới hạn', en: 'Limited' },
  preorder: { vi: 'Đặt trước', en: 'Pre-order' },
  eco: { vi: 'Thân thiện môi trường', en: 'Eco-friendly' },
  organic: { vi: 'Hữu cơ', en: 'Organic' },
  handmade: { vi: 'Thủ công', en: 'Handmade' },
  premium: { vi: 'Cao cấp', en: 'Premium' },
  office: { vi: 'Văn phòng', en: 'Office' },
  gaming: { vi: 'Gaming', en: 'Gaming' },
  audio: { vi: 'Âm thanh', en: 'Audio' },
  home: { vi: 'Gia dụng', en: 'Home' },
  kitchen: { vi: 'Nhà bếp', en: 'Kitchen' },
  outdoor: { vi: 'Dã ngoại', en: 'Outdoor' },
  fashion: { vi: 'Thời trang', en: 'Fashion' },
  tech: { vi: 'Công nghệ', en: 'Tech' },
  accessory: { vi: 'Phụ kiện', en: 'Accessory' },
  accessories: { vi: 'Phụ kiện', en: 'Accessories' },
  gift: { vi: 'Quà tặng', en: 'Gift' },
  bundle: { vi: 'Combo tiết kiệm', en: 'Bundle' },
  kids: { vi: 'Trẻ em', en: 'Kids' },
  baby: { vi: 'Mẹ & Bé', en: 'Baby' },
  health: { vi: 'Sức khỏe', en: 'Health' },
  furniture: { vi: 'Nội thất', en: 'Furniture' },
  decor: { vi: 'Trang trí', en: 'Decor' },
  storage: { vi: 'Lưu trữ', en: 'Storage' },
  'smart-home': { vi: 'Nhà thông minh', en: 'Smart home' },
  wireless: { vi: 'Không dây', en: 'Wireless' },
  'usb-c': { vi: 'USB-C', en: 'USB-C' },
  led: { vi: 'LED', en: 'LED' },
  ergonomic: { vi: 'Công thái học', en: 'Ergonomic' },
};

function normalizeLookupKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '-');
}

function normalizeAttrLookupKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function isPlainAsciiSlug(raw: string): boolean {
  return /^[a-z0-9][a-z0-9_-]*$/.test(raw.trim());
}

function humanizeSlug(raw: string): string {
  const words = raw
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (!words) return '';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function formatAttributeGroupLabel(
  group: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (group ?? '').trim();
  if (!clean) {
    return locale === 'en' ? 'Technical specifications' : 'Thông số kỹ thuật';
  }
  const hit = ATTRIBUTE_GROUP_LABELS[normalizeAttrLookupKey(clean)];
  if (hit) return hit[locale];
  return isPlainAsciiSlug(clean) ? humanizeSlug(clean) : clean;
}

export function formatAttributeKeyLabel(
  key: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (key ?? '').trim();
  if (!clean) return '';
  const hit = ATTRIBUTE_KEY_LABELS[normalizeAttrLookupKey(clean)];
  if (hit) return hit[locale];
  return isPlainAsciiSlug(clean) ? humanizeSlug(clean) : clean;
}

export function formatOptionValueLabel(
  value: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (value ?? '').trim();
  if (!clean) return '';
  const hit = OPTION_VALUE_LABELS[normalizeLookupKey(clean)];
  if (hit) return hit[locale];
  // Only humanize single lowercase slug values like "matte-silver"; keep codes/units untouched
  if (/^[a-z]+(?:-[a-z]+)+$/.test(clean)) {
    return humanizeSlug(clean);
  }
  return clean;
}

export function formatProductTagLabel(
  tag: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (tag ?? '').trim();
  if (!clean) return '';
  const hit = PRODUCT_TAG_LABELS[normalizeLookupKey(clean)];
  if (hit) return hit[locale];
  return isPlainAsciiSlug(clean) ? humanizeSlug(clean) : clean;
}

export function formatVariantAttributesInline(
  attributes: Array<{ k: string; v: string }>,
  locale: DisplayLocale = 'vi'
): string {
  return attributes
    .map(
      (a) =>
        `${formatAttributeKeyLabel(a.k, locale)}: ${formatOptionValueLabel(a.v, locale)}`
    )
    .join(' · ');
}

export const DEFAULT_BRAND_TAGLINE_VI =
  'Thiết bị kiến trúc & không gian làm việc tinh gọn';
export const DEFAULT_BRAND_TAGLINE_EN =
  'Architectural Hardware & Minimal Workspace Gear';
export const DEFAULT_BRAND_DESCRIPTION_VI =
  'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu danh mục và nội dung công khai từ TM-Admin.';
export const DEFAULT_BRAND_DESCRIPTION_EN =
  'Official online storefront synchronized with the TM-Admin public catalog and content.';

const KNOWN_VI_DEFAULT_TAGLINES = new Set([
  DEFAULT_BRAND_TAGLINE_VI,
  'Thiết bị kiến trúc & không gian làm việc',
  'Thiết bị kiến trúc tinh gọn cho không gian làm việc chính xác.',
]);

const KNOWN_VI_DEFAULT_DESCRIPTIONS = new Set([
  DEFAULT_BRAND_DESCRIPTION_VI,
  'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu công khai từ TM-Admin.',
  'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu danh mục từ TM-Admin.',
  'Cửa hàng trực tuyến chính hãng đồng bộ dữ liệu công khai TM-Admin.',
  'Cửa hàng trực tuyến chiếu sáng kiến trúc, hệ bàn làm việc nhôm CNC, tiêu âm và phần cứng chính xác.',
]);

export function localizeBrandTagline(
  tagline: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (tagline ?? '').trim();
  if (!clean) {
    return locale === 'en' ? DEFAULT_BRAND_TAGLINE_EN : DEFAULT_BRAND_TAGLINE_VI;
  }
  if (locale === 'en' && KNOWN_VI_DEFAULT_TAGLINES.has(clean)) {
    return DEFAULT_BRAND_TAGLINE_EN;
  }
  return clean;
}

export function localizeBrandDescription(
  description: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (description ?? '').trim();
  if (!clean) {
    return locale === 'en'
      ? DEFAULT_BRAND_DESCRIPTION_EN
      : DEFAULT_BRAND_DESCRIPTION_VI;
  }
  if (locale === 'en' && KNOWN_VI_DEFAULT_DESCRIPTIONS.has(clean)) {
    return DEFAULT_BRAND_DESCRIPTION_EN;
  }
  return clean;
}

const ARTICLE_CATEGORY_LABELS: Record<string, LocalizedLabel> = {
  'đánh giá sản phẩm': { vi: 'Đánh giá sản phẩm', en: 'Product Reviews' },
  'đồ chơi công nghệ': { vi: 'Đồ chơi công nghệ', en: 'Tech Gadgets' },
  'hướng dẫn': { vi: 'Hướng dẫn', en: 'Guides' },
  'nghiên cứu điển hình': { vi: 'Nghiên cứu điển hình', en: 'Case Studies' },
  'xu hướng ai': { vi: 'Xu hướng AI', en: 'AI Trends' },
  'tin tức': { vi: 'Tin tức', en: 'News' },
  'tin tức chung': { vi: 'Tin tức chung', en: 'General News' },
  'cẩm nang': { vi: 'Cẩm nang', en: 'Guides' },
  'kiến thức': { vi: 'Kiến thức', en: 'Insights' },
  'sự kiện': { vi: 'Sự kiện', en: 'Events' },
  'khuyến mãi': { vi: 'Khuyến mãi', en: 'Promotions' },
  'thông báo': { vi: 'Thông báo', en: 'Announcements' },
  'sản phẩm mới': { vi: 'Sản phẩm mới', en: 'New Releases' },
  'chính sách': { vi: 'Chính sách', en: 'Policies' },
  'bảo hành': { vi: 'Bảo hành', en: 'Warranty' },
  'góc nhìn': { vi: 'Góc nhìn', en: 'Perspectives' },
  'tư vấn': { vi: 'Tư vấn', en: 'Advisory' },
  'tài liệu': { vi: 'Tài liệu', en: 'Resources' },
};

export function formatArticleCategoryLabel(
  category: string | undefined,
  locale: DisplayLocale = 'vi'
): string {
  const clean = (category ?? '').trim();
  if (!clean) {
    return locale === 'en' ? 'Journal' : 'Tin tức';
  }
  if (locale !== 'en') return clean;
  const hit = ARTICLE_CATEGORY_LABELS[clean.toLowerCase()];
  return hit ? hit.en : clean;
}

