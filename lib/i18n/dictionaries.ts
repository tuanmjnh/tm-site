export type AppLocale = 'vi' | 'en';

export interface Dictionary {
  common: {
    home: string;
    products: string;
    articles: string;
    about: string;
    contact: string;
    search: string;
    scanQr: string;
    cart: string;
    checkout: string;
    account: string;
    customize: string;
    viewAll: string;
    learnMore: string;
    backToCatalog: string;
    close: string;
    save: string;
    cancel: string;
    reset: string;
    loading: string;
    inStock: string;
    lowStock: string;
    outOfStock: string;
    preorder: string;
    contactForPrice: string;
    freeShippingLabel: string;
    skipToContent: string;
    results: string;
    minuteRead: string;
  };
  header: {
    searchShortcut: string;
    openCart: string;
    openCustomizer: string;
    openQrScanner: string;
    signInGoogle: string;
    myAccount: string;
    signOut: string;
    installApp: string;
    menu: string;
  };
  product: {
    addToCart: string;
    addedToCart: string;
    buyNow: string;
    requestQuote: string;
    saveWishlist: string;
    savedWishlist: string;
    quantity: string;
    variantLabel: string;
    specifications: string;
    description: string;
    relatedProducts: string;
    productQr: string;
    downloadQr: string;
    warrantyNote: string;
    quickAdd: string;
  };
  cart: {
    title: string;
    emptyTitle: string;
    emptyDescription: string;
    subtotal: string;
    shipping: string;
    shippingFree: string;
    discount: string;
    total: string;
    freeShipRemaining: string;
    freeShipUnlocked: string;
    promoPlaceholder: string;
    applyPromo: string;
    removePromo: string;
    promoApplied: string;
    promoInvalid: string;
    proceedCheckout: string;
    viewFullCart: string;
    clearCart: string;
    itemsCount: string;
  };
  checkout: {
    title: string;
    subtitle: string;
    shippingInfo: string;
    fullName: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    note: string;
    paymentMethod: string;
    codLabel: string;
    codDesc: string;
    bankLabel: string;
    bankDesc: string;
    placeOrder: string;
    placingOrder: string;
    orderSummary: string;
    confirmedTitle: string;
    confirmedDesc: string;
    orderCode: string;
    viewOrders: string;
    continueShopping: string;
    signInToSync: string;
    bankQrTitle: string;
    bankQrHint: string;
  };
  account: {
    title: string;
    subtitle: string;
    signInTitle: string;
    signInDesc: string;
    signInGoogleBtn: string;
    signingIn: string;
    profileTab: string;
    ordersTab: string;
    wishlistTab: string;
    savedAddressTitle: string;
    saveProfile: string;
    profileSaved: string;
    noOrdersTitle: string;
    noOrdersDesc: string;
    noWishlistTitle: string;
    noWishlistDesc: string;
    verifiedAccount: string;
    orderStatusPending: string;
    orderStatusConfirmed: string;
    orderStatusShipping: string;
    orderStatusDelivered: string;
  };
  articles: {
    title: string;
    subtitle: string;
    allFormats: string;
    formatStandard: string;
    formatGallery: string;
    formatVideo: string;
    formatAudio: string;
    formatGuide: string;
    formatQuote: string;
    formatLink: string;
    tableOfContents: string;
    photoGallery: string;
    videoChapters: string;
    audioBriefing: string;
    externalResource: string;
    openResource: string;
    stepGuide: string;
    relatedArticles: string;
    shareArticle: string;
    linkCopied: string;
  };
  orderLookup: {
    title: string;
    subtitle: string;
    codeLabel: string;
    codePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    submitBtn: string;
    searching: string;
    notFound: string;
    sampleHint: string;
    paymentStatus: string;
    orderDate: string;
    shippingTo: string;
    itemsTitle: string;
    trackAnother: string;
  };
  qr: {
    title: string;
    subtitle: string;
    cameraTab: string;
    uploadTab: string;
    demoTab: string;
    startCamera: string;
    stopCamera: string;
    switchCamera: string;
    cameraHint: string;
    cameraDenied: string;
    cameraUnavailable: string;
    uploadDrop: string;
    uploadBtn: string;
    decoding: string;
    noQrFound: string;
    scanResult: string;
    matchedProduct: string;
    viewProduct: string;
    addMatchedToCart: string;
    applyVoucher: string;
    openSafeLink: string;
    copyText: string;
    copied: string;
    scanAgain: string;
    demoDesc: string;
    simulateScan: string;
    manualInputPlaceholder: string;
    lookupBtn: string;
  };
  customizer: {
    title: string;
    subtitle: string;
    languageLabel: string;
    themeModeLabel: string;
    light: string;
    dark: string;
    system: string;
    accentLabel: string;
    surfaceLabel: string;
    surfaceGlass: string;
    surfaceSolid: string;
    radiusLabel: string;
    radiusSharp: string;
    radiusBalanced: string;
    radiusRounded: string;
    densityLabel: string;
    densityCompact: string;
    densityComfortable: string;
    pwaLabel: string;
    pwaInstalled: string;
    pwaInstallDesc: string;
    resetDefaults: string;
    syncedCloud: string;
  };
  pwa: {
    installTitle: string;
    installShort: string;
    iosGuideTitle: string;
    iosStep1: string;
    iosStep2: string;
    offlineBanner: string;
    backOnline: string;
  };
  search: {
    placeholder: string;
    recentSearches: string;
    clearHistory: string;
    quickSuggestions: string;
    quickAccess: string;
    productsTab: string;
    articlesTab: string;
    articleCategoriesTab: string;
    categoriesTab: string;
    pagesTab: string;
    allTab: string;
    noResults: string;
    enterHint: string;
    scanShortcut: string;
  };
}

const VI: Dictionary = {
  common: {
    home: 'Trang chủ',
    products: 'Sản phẩm',
    articles: 'Bài viết',
    about: 'Giới thiệu',
    contact: 'Liên hệ',
    search: 'Tìm kiếm',
    scanQr: 'Quét QR',
    cart: 'Giỏ hàng',
    checkout: 'Thanh toán',
    account: 'Tài khoản',
    customize: 'Tùy biến giao diện',
    viewAll: 'Xem tất cả',
    learnMore: 'Tìm hiểu thêm',
    backToCatalog: 'Quay lại danh mục',
    close: 'Đóng',
    save: 'Lưu thay đổi',
    cancel: 'Hủy',
    reset: 'Đặt lại mặc định',
    loading: 'Đang tải...',
    inStock: 'Còn hàng',
    lowStock: 'Sắp hết hàng',
    outOfStock: 'Tạm hết hàng',
    preorder: 'Đặt trước',
    contactForPrice: 'Liên hệ báo giá',
    freeShippingLabel: 'Miễn phí vận chuyển đơn từ 3.000.000 ₫',
    skipToContent: 'Chuyển tới nội dung chính',
    results: 'kết quả',
    minuteRead: 'phút đọc',
  },
  header: {
    searchShortcut: 'Tìm sản phẩm, tin tức, giới thiệu, liên hệ (Ctrl+K)',
    openCart: 'Mở giỏ hàng',
    openCustomizer: 'Tùy biến giao diện & màu sắc',
    openQrScanner: 'Quét mã QR sản phẩm',
    signInGoogle: 'Đăng nhập Google',
    myAccount: 'Tài khoản của tôi',
    signOut: 'Đăng xuất',
    installApp: 'Cài ứng dụng',
    menu: 'Menu',
  },
  product: {
    addToCart: 'Thêm vào giỏ',
    addedToCart: 'Đã thêm vào giỏ hàng',
    buyNow: 'Mua ngay',
    requestQuote: 'Yêu cầu báo giá dự án',
    saveWishlist: 'Lưu yêu thích',
    savedWishlist: 'Đã lưu yêu thích',
    quantity: 'Số lượng',
    variantLabel: 'Phiên bản cấu hình',
    specifications: 'Thông số kỹ thuật',
    description: 'Chi tiết kỹ thuật',
    relatedProducts: 'Sản phẩm liên quan',
    productQr: 'Mã QR sản phẩm',
    downloadQr: 'Tải mã QR (PNG)',
    warrantyNote: 'Bảo hành chính hãng 24 tháng theo mã SKU · Đổi mới trong 14 ngày nếu lỗi kỹ thuật.',
    quickAdd: 'Thêm nhanh',
  },
  cart: {
    title: 'Giỏ hàng của bạn',
    emptyTitle: 'Giỏ hàng đang trống',
    emptyDescription: 'Khám phá danh mục chiếu sáng kiến trúc, bàn làm việc và tiêu âm để bắt đầu.',
    subtotal: 'Tạm tính',
    shipping: 'Phí vận chuyển',
    shippingFree: 'Miễn phí',
    discount: 'Ưu đãi',
    total: 'Tổng cộng',
    freeShipRemaining: 'Mua thêm {amount} để được miễn phí vận chuyển toàn quốc.',
    freeShipUnlocked: 'Đơn hàng đủ điều kiện miễn phí vận chuyển tiêu chuẩn.',
    promoPlaceholder: 'Nhập mã ưu đãi (vd: TMSITE10)',
    applyPromo: 'Áp dụng',
    removePromo: 'Gỡ mã',
    promoApplied: 'Đã áp dụng mã giảm 10% (TMSITE10)',
    promoInvalid: 'Mã ưu đãi không hợp lệ. Thử TMSITE10 để giảm 10%.',
    proceedCheckout: 'Tiến hành thanh toán',
    viewFullCart: 'Xem chi tiết giỏ hàng',
    clearCart: 'Xóa giỏ hàng',
    itemsCount: '{count} sản phẩm',
  },
  checkout: {
    title: 'Thanh toán đơn hàng',
    subtitle: 'Xác nhận địa chỉ giao nhận và phương thức thanh toán.',
    shippingInfo: 'Thông tin giao hàng',
    fullName: 'Họ và tên người nhận',
    phone: 'Số điện thoại',
    email: 'Email nhận hóa đơn',
    address: 'Địa chỉ giao hàng chi tiết',
    city: 'Tỉnh / Thành phố',
    note: 'Ghi chú giao hàng (tuỳ chọn)',
    paymentMethod: 'Phương thức thanh toán',
    codLabel: 'Thanh toán khi nhận hàng (COD)',
    codDesc: 'Kiểm tra ngoại quan kiện hàng và thanh toán trực tiếp cho đơn vị vận chuyển.',
    bankLabel: 'Chuyển khoản ngân hàng (VietQR)',
    bankDesc: 'Quét mã QR chuyển khoản nhanh 24/7, xác nhận tự động theo mã đơn hàng.',
    placeOrder: 'Xác nhận đặt hàng',
    placingOrder: 'Đang tạo đơn hàng...',
    orderSummary: 'Tóm tắt đơn hàng',
    confirmedTitle: 'Đặt hàng thành công',
    confirmedDesc: 'Đơn hàng của bạn đã được ghi nhận và đang chuẩn bị xuất kho.',
    orderCode: 'Mã đơn hàng',
    viewOrders: 'Theo dõi đơn hàng',
    continueShopping: 'Tiếp tục mua sắm',
    signInToSync: 'Đăng nhập bằng Google để lưu lịch sử đơn hàng và đồng bộ giữa các thiết bị.',
    bankQrTitle: 'Mã QR chuyển khoản tham khảo',
    bankQrHint: 'Nội dung chuyển khoản sẽ tự động gắn mã đơn hàng sau khi bạn xác nhận.',
  },
  account: {
    title: 'Tài khoản khách hàng',
    subtitle: 'Quản lý hồ sơ giao nhận, lịch sử đơn hàng và sản phẩm đã lưu.',
    signInTitle: 'Đăng nhập bằng tài khoản Google',
    signInDesc: 'Đồng bộ giỏ hàng, lịch sử đơn hàng, danh sách yêu thích và cấu hình giao diện trên mọi thiết bị.',
    signInGoogleBtn: 'Tiếp tục với Google',
    signingIn: 'Đang kết nối Google...',
    profileTab: 'Hồ sơ & Địa chỉ',
    ordersTab: 'Đơn hàng',
    wishlistTab: 'Đã lưu',
    savedAddressTitle: 'Thông tin giao hàng mặc định',
    saveProfile: 'Lưu thông tin',
    profileSaved: 'Đã cập nhật hồ sơ giao hàng.',
    noOrdersTitle: 'Chưa có đơn hàng nào',
    noOrdersDesc: 'Các đơn hàng bạn đặt sẽ hiển thị đầy đủ trạng thái và hóa đơn tại đây.',
    noWishlistTitle: 'Danh sách yêu thích trống',
    noWishlistDesc: 'Nhấn biểu tượng lưu trên trang sản phẩm để theo dõi các mẫu quan tâm.',
    verifiedAccount: 'Tài khoản Google đã xác thực',
    orderStatusPending: 'Chờ xác nhận',
    orderStatusConfirmed: 'Đã xác nhận',
    orderStatusShipping: 'Đang giao hàng',
    orderStatusDelivered: 'Đã giao thành công',
  },
  articles: {
    title: 'Tạp chí kỹ thuật & Kiến trúc',
    subtitle: 'Bài viết hỗ trợ đầy đủ 7 định dạng TM-Admin: phân tích, bộ ảnh, video, podcast âm thanh, trích dẫn, liên kết tham chiếu và hướng dẫn từng bước.',
    allFormats: 'Tất cả định dạng',
    formatStandard: 'Phân tích chuyên sâu',
    formatGallery: 'Bộ sưu tập ảnh',
    formatVideo: 'Video kỹ thuật',
    formatAudio: 'Âm thanh / Podcast',
    formatGuide: 'Hướng dẫn từng bước',
    formatQuote: 'Góc nhìn thiết kế',
    formatLink: 'Tài liệu liên kết',
    tableOfContents: 'Mục lục bài viết',
    photoGallery: 'Thư viện hình ảnh',
    videoChapters: 'Phân đoạn video',
    audioBriefing: 'Bản thu trao đổi kỹ thuật',
    externalResource: 'Tài liệu tham chiếu ngoài',
    openResource: 'Mở tài liệu gốc',
    stepGuide: 'Quy trình thực hiện',
    relatedArticles: 'Bài viết cùng chuyên mục',
    shareArticle: 'Sao chép liên kết',
    linkCopied: 'Đã sao chép đường dẫn bài viết',
  },
  orderLookup: {
    title: 'Tra cứu đơn hàng không cần đăng nhập',
    subtitle: 'Nhập mã đơn hàng và số điện thoại nhận hàng để kiểm tra trạng thái xử lý đồng bộ với TM-Admin.',
    codeLabel: 'Mã đơn hàng',
    codePlaceholder: 'Ví dụ: TM-2612-DEMO1',
    phoneLabel: 'Số điện thoại đặt hàng',
    phonePlaceholder: 'Ví dụ: 0901234567',
    submitBtn: 'Tra cứu đơn hàng',
    searching: 'Đang kiểm tra đơn hàng...',
    notFound: 'Không tìm thấy đơn hàng khớp với mã đơn và số điện thoại vừa nhập.',
    sampleHint: 'Dùng thử mã mẫu TM-2612-DEMO1 với số 0901234567 hoặc mã đơn bạn vừa đặt.',
    paymentStatus: 'Thanh toán',
    orderDate: 'Ngày đặt',
    shippingTo: 'Địa chỉ giao nhận',
    itemsTitle: 'Sản phẩm trong đơn',
    trackAnother: 'Tra cứu đơn khác',
  },
  qr: {
    title: 'Quét mã QR & Tra cứu sản phẩm',
    subtitle: 'Quét mã QR trên sản phẩm, tem SKU, phiếu bảo hành hoặc tải ảnh chứa mã QR để tra cứu tức thì.',
    cameraTab: 'Camera trực tiếp',
    uploadTab: 'Tải ảnh mã QR',
    demoTab: 'Mã QR mẫu',
    startCamera: 'Bật camera quét mã',
    stopCamera: 'Tắt camera',
    switchCamera: 'Đổi camera',
    cameraHint: 'Đưa mã QR vào khung trung tâm để nhận diện tự động.',
    cameraDenied: 'Trình duyệt chưa cấp quyền camera. Bạn có thể chuyển sang tab Tải ảnh mã QR hoặc thử Mã QR mẫu.',
    cameraUnavailable: 'Thiết bị không hỗ trợ camera trực tiếp trong môi trường này. Hãy tải ảnh QR hoặc nhập mã SKU.',
    uploadDrop: 'Chọn tệp ảnh PNG/JPG chứa mã QR',
    uploadBtn: 'Chọn ảnh từ thiết bị',
    decoding: 'Đang giải mã...',
    noQrFound: 'Không tìm thấy mã QR hợp lệ trong ảnh. Vui lòng thử ảnh rõ nét hơn.',
    scanResult: 'Kết quả giải mã',
    matchedProduct: 'Khớp sản phẩm chính hãng',
    viewProduct: 'Xem chi tiết sản phẩm',
    addMatchedToCart: 'Thêm vào giỏ ngay',
    applyVoucher: 'Áp dụng mã ưu đãi',
    openSafeLink: 'Mở liên kết',
    copyText: 'Sao chép nội dung',
    copied: 'Đã sao chép',
    scanAgain: 'Quét mã khác',
    demoDesc: 'Tải về hoặc mô phỏng quét mã QR thật của các sản phẩm tiêu biểu và mã ưu đãi.',
    simulateScan: 'Thử quét mã này',
    manualInputPlaceholder: 'Hoặc nhập nhanh mã SKU / Barcode (vd: TM-LM-01)...',
    lookupBtn: 'Tra cứu',
  },
  customizer: {
    title: 'Tùy biến giao diện',
    subtitle: 'Điều chỉnh màu sắc, bề mặt kính, bo góc và ngôn ngữ hiển thị theo sở thích của bạn.',
    languageLabel: 'Ngôn ngữ hiển thị',
    themeModeLabel: 'Chế độ sáng / tối',
    light: 'Sáng',
    dark: 'Tối',
    system: 'Hệ thống',
    accentLabel: 'Bảng màu chủ đạo',
    surfaceLabel: 'Chất liệu bề mặt',
    surfaceGlass: 'Kính mờ (Glass)',
    surfaceSolid: 'Phẳng đặc (Solid)',
    radiusLabel: 'Độ bo góc',
    radiusSharp: 'Sắc cạnh',
    radiusBalanced: 'Cân bằng',
    radiusRounded: 'Mềm mại',
    densityLabel: 'Mật độ bố cục',
    densityCompact: 'Gọn gàng',
    densityComfortable: 'Thoáng rộng',
    pwaLabel: 'Ứng dụng web (PWA)',
    pwaInstalled: 'Đang chạy ở chế độ ứng dụng độc lập',
    pwaInstallDesc: 'Cài đặt TM-Site lên màn hình chính để truy cập nhanh và duyệt ngoại tuyến.',
    resetDefaults: 'Khôi phục mặc định',
    syncedCloud: 'Tự động đồng bộ vào tài khoản Google của bạn',
  },
  pwa: {
    installTitle: 'Cài đặt ứng dụng TM-Site',
    installShort: 'Cài app',
    iosGuideTitle: 'Cài đặt trên iPhone / iPad',
    iosStep1: '1. Nhấn nút Chia sẻ (Share) trên thanh công cụ Safari.',
    iosStep2: '2. Cuộn xuống và chọn Thêm vào Màn hình chính (Add to Home Screen).',
    offlineBanner: 'Đang ở chế độ ngoại tuyến — hiển thị dữ liệu đã lưu tạm.',
    backOnline: 'Đã kết nối lại mạng.',
  },
  search: {
    placeholder: 'Tìm sản phẩm, SKU, loại tin, giới thiệu, liên hệ...',
    recentSearches: 'Tìm kiếm gần đây',
    clearHistory: 'Xóa lịch sử',
    quickSuggestions: 'Gợi ý phổ biến',
    quickAccess: 'Truy cập nhanh',
    productsTab: 'Sản phẩm',
    articlesTab: 'Bài viết',
    articleCategoriesTab: 'Loại tin & Chuyên mục',
    categoriesTab: 'Danh mục sản phẩm',
    pagesTab: 'Trang & Liên hệ',
    allTab: 'Tất cả',
    noResults: 'Không tìm thấy kết quả phù hợp cho',
    enterHint: 'Nhấn Enter để mở trang tìm kiếm đầy đủ',
    scanShortcut: 'Quét QR',
  },
};

const EN: Dictionary = {
  common: {
    home: 'Home',
    products: 'Products',
    articles: 'Journal',
    about: 'About',
    contact: 'Contact',
    search: 'Search',
    scanQr: 'Scan QR',
    cart: 'Cart',
    checkout: 'Checkout',
    account: 'Account',
    customize: 'Customize UI',
    viewAll: 'View all',
    learnMore: 'Learn more',
    backToCatalog: 'Back to catalog',
    close: 'Close',
    save: 'Save changes',
    cancel: 'Cancel',
    reset: 'Reset defaults',
    loading: 'Loading...',
    inStock: 'In stock',
    lowStock: 'Low stock',
    outOfStock: 'Out of stock',
    preorder: 'Pre-order',
    contactForPrice: 'Request quote',
    freeShippingLabel: 'Free shipping on orders over 3,000,000 ₫',
    skipToContent: 'Skip to main content',
    results: 'results',
    minuteRead: 'min read',
  },
  header: {
    searchShortcut: 'Search products, journal, about, contact (Ctrl+K)',
    openCart: 'Open shopping cart',
    openCustomizer: 'Customize appearance & colors',
    openQrScanner: 'Scan product QR code',
    signInGoogle: 'Sign in with Google',
    myAccount: 'My Account',
    signOut: 'Sign out',
    installApp: 'Install App',
    menu: 'Menu',
  },
  product: {
    addToCart: 'Add to cart',
    addedToCart: 'Added to cart',
    buyNow: 'Buy now',
    requestQuote: 'Request project quote',
    saveWishlist: 'Save item',
    savedWishlist: 'Saved',
    quantity: 'Quantity',
    variantLabel: 'Configuration',
    specifications: 'Technical specifications',
    description: 'Product overview',
    relatedProducts: 'Related products',
    productQr: 'Product QR code',
    downloadQr: 'Download QR (PNG)',
    warrantyNote: '24-month official warranty by SKU · 14-day replacement for technical defects.',
    quickAdd: 'Quick add',
  },
  cart: {
    title: 'Shopping Cart',
    emptyTitle: 'Your cart is empty',
    emptyDescription: 'Explore architectural luminaires, workspace hardware, and acoustic panels to get started.',
    subtotal: 'Subtotal',
    shipping: 'Shipping',
    shippingFree: 'Free',
    discount: 'Discount',
    total: 'Total',
    freeShipRemaining: 'Add {amount} more to unlock free nationwide shipping.',
    freeShipUnlocked: 'Your order qualifies for complimentary standard shipping.',
    promoPlaceholder: 'Promo code (e.g. TMSITE10)',
    applyPromo: 'Apply',
    removePromo: 'Remove',
    promoApplied: '10% discount applied (TMSITE10)',
    promoInvalid: 'Invalid code. Try TMSITE10 for 10% off.',
    proceedCheckout: 'Proceed to checkout',
    viewFullCart: 'View full cart',
    clearCart: 'Clear cart',
    itemsCount: '{count} items',
  },
  checkout: {
    title: 'Checkout',
    subtitle: 'Confirm delivery details and preferred payment method.',
    shippingInfo: 'Shipping details',
    fullName: 'Recipient full name',
    phone: 'Phone number',
    email: 'Receipt email',
    address: 'Street address',
    city: 'City / Province',
    note: 'Delivery notes (optional)',
    paymentMethod: 'Payment method',
    codLabel: 'Cash on Delivery (COD)',
    codDesc: 'Inspect the parcel upon arrival and pay the courier directly.',
    bankLabel: 'Bank Transfer (VietQR)',
    bankDesc: 'Instant 24/7 QR transfer with automatic order reference matching.',
    placeOrder: 'Place order',
    placingOrder: 'Creating order...',
    orderSummary: 'Order summary',
    confirmedTitle: 'Order confirmed',
    confirmedDesc: 'Your order has been recorded and is being prepared for dispatch.',
    orderCode: 'Order reference',
    viewOrders: 'Track my orders',
    continueShopping: 'Continue shopping',
    signInToSync: 'Sign in with Google to save order history and sync across devices.',
    bankQrTitle: 'Reference transfer QR',
    bankQrHint: 'Your order reference will automatically link once confirmed.',
  },
  account: {
    title: 'Customer Account',
    subtitle: 'Manage shipping profile, order history, and saved products.',
    signInTitle: 'Sign in with Google',
    signInDesc: 'Sync your shopping cart, order history, wishlist, and appearance preferences across devices.',
    signInGoogleBtn: 'Continue with Google',
    signingIn: 'Connecting to Google...',
    profileTab: 'Profile & Address',
    ordersTab: 'Orders',
    wishlistTab: 'Saved',
    savedAddressTitle: 'Default shipping details',
    saveProfile: 'Save profile',
    profileSaved: 'Shipping profile updated.',
    noOrdersTitle: 'No orders yet',
    noOrdersDesc: 'Orders you place will appear here with live status and itemized receipts.',
    noWishlistTitle: 'No saved items',
    noWishlistDesc: 'Tap the bookmark icon on any product to keep track of items you like.',
    verifiedAccount: 'Verified Google Account',
    orderStatusPending: 'Pending confirmation',
    orderStatusConfirmed: 'Confirmed',
    orderStatusShipping: 'In transit',
    orderStatusDelivered: 'Delivered',
  },
  articles: {
    title: 'Engineering & Architecture Journal',
    subtitle: 'All 7 TM-Admin editorial formats: essays, photo lookbooks, technical videos, studio audio briefings, quotes, external references, and step-by-step guides.',
    allFormats: 'All formats',
    formatStandard: 'Editorial Essay',
    formatGallery: 'Photo Lookbook',
    formatVideo: 'Technical Video',
    formatAudio: 'Audio Briefing',
    formatGuide: 'Step-by-Step Guide',
    formatQuote: 'Design Perspective',
    formatLink: 'External Reference',
    tableOfContents: 'On this page',
    photoGallery: 'Photo gallery',
    videoChapters: 'Video chapters',
    audioBriefing: 'Studio audio briefing',
    externalResource: 'Curated reference link',
    openResource: 'Open reference',
    stepGuide: 'Installation steps',
    relatedArticles: 'Related articles',
    shareArticle: 'Copy link',
    linkCopied: 'Article link copied',
  },
  orderLookup: {
    title: 'Guest Order Lookup',
    subtitle: 'Enter your order reference code and recipient phone number to check live fulfillment status.',
    codeLabel: 'Order code',
    codePlaceholder: 'e.g. TM-2612-DEMO1',
    phoneLabel: 'Recipient phone number',
    phonePlaceholder: 'e.g. 0901234567',
    submitBtn: 'Check order status',
    searching: 'Looking up order...',
    notFound: 'No matching order was found for that order code and phone number.',
    sampleHint: 'Try sample order TM-2612-DEMO1 with phone 0901234567, or any order you just placed.',
    paymentStatus: 'Payment',
    orderDate: 'Order date',
    shippingTo: 'Shipping destination',
    itemsTitle: 'Order items',
    trackAnother: 'Look up another order',
  },
  qr: {
    title: 'QR Scanner & Product Lookup',
    subtitle: 'Scan product QR labels, warranty stickers, or upload a QR image for instant lookup.',
    cameraTab: 'Live Camera',
    uploadTab: 'Upload Image',
    demoTab: 'Sample QR',
    startCamera: 'Start camera',
    stopCamera: 'Stop camera',
    switchCamera: 'Switch camera',
    cameraHint: 'Center a QR code inside the guide frame for automatic detection.',
    cameraDenied: 'Camera permission was denied. Switch to Upload Image or try a Sample QR.',
    cameraUnavailable: 'Live camera is unavailable in this environment. Upload a QR image or enter a SKU below.',
    uploadDrop: 'Choose a PNG/JPG image containing a QR code',
    uploadBtn: 'Select image file',
    decoding: 'Decoding...',
    noQrFound: 'No valid QR code detected in this image. Please try a sharper photo.',
    scanResult: 'Decoded result',
    matchedProduct: 'Verified product match',
    viewProduct: 'View product',
    addMatchedToCart: 'Add to cart',
    applyVoucher: 'Apply promo code',
    openSafeLink: 'Open link',
    copyText: 'Copy text',
    copied: 'Copied',
    scanAgain: 'Scan another',
    demoDesc: 'Download or test-scan real QR codes for featured products and promo vouchers.',
    simulateScan: 'Test scan',
    manualInputPlaceholder: 'Or enter SKU / Barcode (e.g. TM-LM-01)...',
    lookupBtn: 'Lookup',
  },
  customizer: {
    title: 'Appearance Studio',
    subtitle: 'Customize color accents, glass surfaces, corner radius, density, and language.',
    languageLabel: 'Language',
    themeModeLabel: 'Theme mode',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
    accentLabel: 'Accent palette',
    surfaceLabel: 'Surface finish',
    surfaceGlass: 'Frosted Glass',
    surfaceSolid: 'Crisp Solid',
    radiusLabel: 'Corner radius',
    radiusSharp: 'Sharp',
    radiusBalanced: 'Balanced',
    radiusRounded: 'Rounded',
    densityLabel: 'Layout density',
    densityCompact: 'Compact',
    densityComfortable: 'Comfortable',
    pwaLabel: 'Web App (PWA)',
    pwaInstalled: 'Running as an installed standalone app',
    pwaInstallDesc: 'Install TM-Site on your home screen for quick access and offline browsing.',
    resetDefaults: 'Reset defaults',
    syncedCloud: 'Automatically synced to your Google account',
  },
  pwa: {
    installTitle: 'Install TM-Site App',
    installShort: 'Install',
    iosGuideTitle: 'Install on iPhone / iPad',
    iosStep1: '1. Tap the Share button in the Safari toolbar.',
    iosStep2: '2. Scroll down and tap Add to Home Screen.',
    offlineBanner: 'Offline mode — browsing cached storefront data.',
    backOnline: 'Connection restored.',
  },
  search: {
    placeholder: 'Search products, SKUs, topics, about, contact...',
    recentSearches: 'Recent searches',
    clearHistory: 'Clear',
    quickSuggestions: 'Popular searches',
    quickAccess: 'Quick access',
    productsTab: 'Products',
    articlesTab: 'Journal',
    articleCategoriesTab: 'News types & topics',
    categoriesTab: 'Product categories',
    pagesTab: 'Pages & Contact',
    allTab: 'All',
    noResults: 'No matching results for',
    enterHint: 'Press Enter for the full search page',
    scanShortcut: 'Scan QR',
  },
};

export function getDictionary(locale: AppLocale): Dictionary {
  return locale === 'en' ? EN : VI;
}
