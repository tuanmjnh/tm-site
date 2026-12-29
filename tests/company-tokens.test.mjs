import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANY_TOKEN_NAMES,
  escapeHtmlValue,
  expandStaticSlugAliases,
  resolveCanonicalLegalSlug,
  resolveCompanyTokenMap,
  resolveCompanyTokens,
} from '../lib/content/company-tokens.ts';

const FULL_COMPANY = {
  brandName: 'TM-Site',
  companyName: 'Công ty TNHH TM-Site Việt Nam',
  taxCode: '0123456789',
  email: 'support@tmsite.vn',
  hotline: '1900 1234',
  phone: '0901 234 567',
  website: 'https://tmsite.vn',
  address: 'Fallback Address',
  addresses: [
    {
      fullAddress: 'Inactive Old Office',
      isDefault: true,
      isActive: false,
    },
    {
      fullAddress: '123 Nguyễn Huệ, Quận 1, TP.HCM',
      isDefault: true,
      isActive: true,
    },
    {
      fullAddress: '456 Cầu Giấy, Hà Nội',
      isDefault: false,
      isActive: true,
    },
  ],
};

test('resolveCompanyTokenMap maps all 7 tokens with proper fallbacks and active default address', () => {
  const map = resolveCompanyTokenMap(FULL_COMPANY);
  for (const key of COMPANY_TOKEN_NAMES) {
    assert.ok(key in map, `missing token ${key}`);
  }
  assert.equal(map.BRAND_NAME, 'TM-Site');
  assert.equal(map.COMPANY_NAME, 'Công ty TNHH TM-Site Việt Nam');
  assert.equal(map.TAX_CODE, '0123456789');
  assert.equal(map.CONTACT_EMAIL, 'support@tmsite.vn');
  assert.equal(map.CONTACT_PHONE, '1900 1234');
  assert.equal(map.COMPANY_ADDRESS, '123 Nguyễn Huệ, Quận 1, TP.HCM');
  assert.equal(map.WEBSITE, 'https://tmsite.vn');

  const fallbackMap = resolveCompanyTokenMap({
    brandName: 'BrandOnly',
    email: 'hi@brand.test',
    phone: '0988 000 111',
    address: 'Fallback Street 1',
  });
  assert.equal(fallbackMap.COMPANY_NAME, 'BrandOnly');
  assert.equal(fallbackMap.CONTACT_PHONE, '0988 000 111');
  assert.equal(fallbackMap.COMPANY_ADDRESS, 'Fallback Street 1');
  assert.equal(fallbackMap.TAX_CODE, '');
  assert.equal(fallbackMap.WEBSITE, '');
});

test('resolveCompanyTokens supports optional whitespace inside braces', () => {
  const input =
    '{{ BRAND_NAME }} - {{  COMPANY_NAME  }} ({{TAX_CODE}}) · {{ CONTACT_EMAIL}} · {{CONTACT_PHONE }} · {{ COMPANY_ADDRESS }} · {{ WEBSITE }}';
  const out = resolveCompanyTokens(input, FULL_COMPANY);
  assert.ok(!out.includes('{{') && !out.includes('}}'));
  assert.equal(
    out,
    'TM-Site - Công ty TNHH TM-Site Việt Nam (0123456789) · support@tmsite.vn · 1900 1234 · 123 Nguyễn Huệ, Quận 1, TP.HCM · https://tmsite.vn'
  );
});

test('resolveCompanyTokens HTML-escapes injected values when escapeHtml is true', () => {
  const xssCompany = {
    brandName: 'A & B <script>alert(1)</script>',
    companyName: '"Co" onclick="evil()"',
    taxCode: "012'345",
    email: 'safe+<img src=x onerror=alert(1)>@example.com',
    hotline: '1900 <svg/onload=alert(1)>',
    address: '<b>Street</b>',
    website: 'https://example.com/?a=1&b=2',
  };
  const html =
    '<p>{{BRAND_NAME}} | {{COMPANY_NAME}} | {{TAX_CODE}} | {{CONTACT_EMAIL}} | {{CONTACT_PHONE}} | {{COMPANY_ADDRESS}} | {{WEBSITE}}</p>';
  const out = resolveCompanyTokens(html, xssCompany, { escapeHtml: true });
  assert.ok(!out.includes('<script>'));
  assert.ok(!out.includes('<img '));
  assert.ok(!out.includes('<svg'));
  assert.ok(!out.includes('<b>Street</b>'));
  assert.ok(out.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(out.includes('&quot;Co&quot; onclick=&quot;evil()&quot;'));
  assert.ok(out.includes('012&#39;345'));
  assert.ok(out.includes('https://example.com/?a=1&amp;b=2'));
  assert.equal(escapeHtmlValue('<&"\'>'), '&lt;&amp;&quot;&#39;&gt;');
});

test('resolveCompanyTokens strips empty optional fragments when taxCode, website, or address are missing', () => {
  const minimalCompany = {
    brandName: 'TM-Site',
    companyName: 'TM-Site Co.',
    taxCode: '',
    email: 'contact@tmsite.vn',
    hotline: '1900 9999',
    website: '',
    address: '',
  };

  const viHtml =
    '<p>{{COMPANY_NAME}} (MST: {{TAX_CODE}})</p>' +
    '<ul>' +
    '<li><strong>Mã số thuế:</strong> {{TAX_CODE}}</li>' +
    '<li><strong>Website:</strong> {{WEBSITE}}</li>' +
    '<li><strong>Địa chỉ:</strong> {{COMPANY_ADDRESS}}</li>' +
    '<li>Email: {{CONTACT_EMAIL}} · Website: {{WEBSITE}}</li>' +
    '</ul>';

  const viOut = resolveCompanyTokens(viHtml, minimalCompany, { escapeHtml: true });
  assert.equal(viOut.includes('MST:'), false);
  assert.equal(viOut.includes('Mã số thuế'), false);
  assert.equal(viOut.includes('Website:'), false);
  assert.equal(viOut.includes('Địa chỉ:'), false);
  assert.equal(viOut.includes('()'), false);
  assert.ok(viOut.includes('<p>TM-Site Co.</p>'));
  assert.ok(viOut.includes('<li>Email: contact@tmsite.vn</li>'));

  const enText = 'About {{BRAND_NAME}} (Tax ID: {{TAX_CODE}}) · Website: {{WEBSITE}}';
  const enOut = resolveCompanyTokens(enText, minimalCompany);
  assert.equal(enOut, 'About TM-Site');

  const onlyEmptyList =
    '<ul><li>Website: {{WEBSITE}}</li><li>Tax ID: {{TAX_CODE}}</li></ul>';
  assert.equal(
    resolveCompanyTokens(onlyEmptyList, minimalCompany, { escapeHtml: true }),
    ''
  );
});

const STATIC_PAGE_FIXTURES = {
  vi: [
    {
      slug: 'gioi-thieu',
      title: 'Giới thiệu về {{BRAND_NAME}}',
      seoTitle: 'Về {{ BRAND_NAME }} | {{COMPANY_NAME}}',
      seoDescription: 'Tìm hiểu về {{COMPANY_NAME}} (MST: {{TAX_CODE}}).',
      body: '<p>{{COMPANY_NAME}} (MST: {{TAX_CODE}}) hoạt động tại {{COMPANY_ADDRESS}}.</p><ul><li>Hotline: {{CONTACT_PHONE}}</li><li>Website: {{WEBSITE}}</li></ul>',
    },
    {
      slug: 'chinh-sach-bao-hanh',
      title: 'Chính sách bảo hành tại {{BRAND_NAME}}',
      seoTitle: 'Bảo hành & Đổi trả | {{BRAND_NAME}}',
      seoDescription: 'Hỗ trợ bảo hành qua {{CONTACT_EMAIL}} và {{CONTACT_PHONE}}.',
      body: '<p>Liên hệ {{CONTACT_EMAIL}} hoặc {{CONTACT_PHONE}} tại {{COMPANY_ADDRESS}}.</p>',
    },
    {
      slug: 'lien-he',
      title: 'Liên hệ {{BRAND_NAME}}',
      seoTitle: 'Liên hệ {{COMPANY_NAME}}',
      seoDescription: 'Địa chỉ {{COMPANY_ADDRESS}}, email {{CONTACT_EMAIL}}.',
      body: '<ul><li>Đơn vị: {{COMPANY_NAME}}</li><li>MST: {{TAX_CODE}}</li><li>Địa chỉ: {{COMPANY_ADDRESS}}</li><li>Website: {{WEBSITE}}</li></ul>',
    },
    {
      slug: 'chinh-sach-bao-mat',
      title: 'Chính sách bảo mật - {{BRAND_NAME}}',
      seoTitle: 'Chính sách bảo mật {{BRAND_NAME}}',
      seoDescription: 'Bảo vệ dữ liệu người dùng tại {{WEBSITE}}.',
      body: '<p>{{COMPANY_NAME}} (MST: {{TAX_CODE}}) cam kết bảo mật. Liên hệ {{CONTACT_EMAIL}}.</p>',
    },
    {
      slug: 'dieu-khoan-su-dung',
      title: 'Điều khoản sử dụng - {{BRAND_NAME}}',
      seoTitle: 'Điều khoản sử dụng {{BRAND_NAME}}',
      seoDescription: 'Quy định sử dụng website {{WEBSITE}} của {{COMPANY_NAME}}.',
      body: '<p>Mọi giao dịch tại {{WEBSITE}} chịu sự quản lý của {{COMPANY_NAME}}.</p>',
    },
    {
      slug: 'chinh-sach-van-chuyen',
      title: 'Vận chuyển & Lắp đặt - {{BRAND_NAME}}',
      seoTitle: 'Vận chuyển & Lắp đặt | {{BRAND_NAME}}',
      seoDescription: 'Giao lắp từ {{COMPANY_ADDRESS}}. Hotline {{CONTACT_PHONE}}.',
      body: '<p>Đội ngũ {{BRAND_NAME}} xuất kho từ {{COMPANY_ADDRESS}}. Gọi {{CONTACT_PHONE}}.</p>',
    },
    {
      slug: 'cau-hoi-thuong-gap',
      title: 'Câu hỏi thường gặp | {{BRAND_NAME}}',
      seoTitle: 'FAQ | {{BRAND_NAME}}',
      seoDescription: 'Giải đáp thắc mắc từ {{COMPANY_NAME}} ({{CONTACT_EMAIL}}).',
      body: '<p>Gửi câu hỏi tới {{CONTACT_EMAIL}} hoặc truy cập {{WEBSITE}}.</p>',
    },
  ],
  en: [
    {
      slug: 'gioi-thieu',
      title: 'About {{BRAND_NAME}}',
      seoTitle: 'About {{ BRAND_NAME }} | {{COMPANY_NAME}}',
      seoDescription: 'Learn more about {{COMPANY_NAME}} (Tax ID: {{TAX_CODE}}).',
      body: '<p>{{COMPANY_NAME}} (Tax ID: {{TAX_CODE}}) is located at {{COMPANY_ADDRESS}}.</p><ul><li>Hotline: {{CONTACT_PHONE}}</li><li>Website: {{WEBSITE}}</li></ul>',
    },
    {
      slug: 'chinh-sach-bao-hanh',
      title: 'Warranty & Returns at {{BRAND_NAME}}',
      seoTitle: 'Warranty & Returns | {{BRAND_NAME}}',
      seoDescription: 'Warranty support via {{CONTACT_EMAIL}} and {{CONTACT_PHONE}}.',
      body: '<p>Reach {{CONTACT_EMAIL}} or {{CONTACT_PHONE}} at {{COMPANY_ADDRESS}}.</p>',
    },
    {
      slug: 'lien-he',
      title: 'Contact {{BRAND_NAME}}',
      seoTitle: 'Contact {{COMPANY_NAME}}',
      seoDescription: 'Address {{COMPANY_ADDRESS}}, email {{CONTACT_EMAIL}}.',
      body: '<ul><li>Company: {{COMPANY_NAME}}</li><li>Tax ID: {{TAX_CODE}}</li><li>Address: {{COMPANY_ADDRESS}}</li><li>Website: {{WEBSITE}}</li></ul>',
    },
    {
      slug: 'chinh-sach-bao-mat',
      title: 'Privacy Policy - {{BRAND_NAME}}',
      seoTitle: 'Privacy Policy | {{BRAND_NAME}}',
      seoDescription: 'How {{COMPANY_NAME}} protects your data on {{WEBSITE}}.',
      body: '<p>{{COMPANY_NAME}} (Tax ID: {{TAX_CODE}}) protects user privacy. Contact {{CONTACT_EMAIL}}.</p>',
    },
    {
      slug: 'dieu-khoan-su-dung',
      title: 'Terms of Service - {{BRAND_NAME}}',
      seoTitle: 'Terms of Service | {{BRAND_NAME}}',
      seoDescription: 'Terms governing {{WEBSITE}} operated by {{COMPANY_NAME}}.',
      body: '<p>Using {{WEBSITE}} is subject to terms from {{COMPANY_NAME}}.</p>',
    },
    {
      slug: 'chinh-sach-van-chuyen',
      title: 'Shipping & Installation - {{BRAND_NAME}}',
      seoTitle: 'Shipping & Installation | {{BRAND_NAME}}',
      seoDescription: 'Dispatched from {{COMPANY_ADDRESS}}. Hotline {{CONTACT_PHONE}}.',
      body: '<p>{{BRAND_NAME}} dispatches orders from {{COMPANY_ADDRESS}}. Call {{CONTACT_PHONE}}.</p>',
    },
    {
      slug: 'cau-hoi-thuong-gap',
      title: 'FAQ | {{BRAND_NAME}}',
      seoTitle: 'Frequently Asked Questions | {{BRAND_NAME}}',
      seoDescription: 'Answers from {{COMPANY_NAME}} ({{CONTACT_EMAIL}}).',
      body: '<p>Email {{CONTACT_EMAIL}} or visit {{WEBSITE}}.</p>',
    },
  ],
};

test('all 7 static pages in vi and en contain zero unresolved tokens', () => {
  for (const locale of ['vi', 'en']) {
    const pages = STATIC_PAGE_FIXTURES[locale];
    assert.equal(pages.length, 7);

    for (const page of pages) {
      const resolvedTitle = resolveCompanyTokens(page.title, FULL_COMPANY);
      const resolvedSeoTitle = resolveCompanyTokens(page.seoTitle, FULL_COMPANY);
      const resolvedSeoDesc = resolveCompanyTokens(page.seoDescription, FULL_COMPANY);
      const resolvedBody = resolveCompanyTokens(page.body, FULL_COMPANY, {
        escapeHtml: true,
      });

      for (const value of [
        resolvedTitle,
        resolvedSeoTitle,
        resolvedSeoDesc,
        resolvedBody,
      ]) {
        assert.equal(
          value.includes('{{') || value.includes('}}'),
          false,
          `Found leftover braces on ${locale}/${page.slug}: ${value}`
        );
      }
    }
  }
});

test('legal slug aliases expand and canonicalize properly', () => {
  for (const slug of ['privacy', 'privacy-policy', 'chinh-sach-bao-mat']) {
    assert.deepEqual(expandStaticSlugAliases(slug), [
      'chinh-sach-bao-mat',
      'privacy-policy',
      'privacy',
    ]);
    assert.equal(resolveCanonicalLegalSlug(slug), 'chinh-sach-bao-mat');
  }

  for (const slug of ['terms', 'terms-of-service', 'dieu-khoan-su-dung']) {
    assert.deepEqual(expandStaticSlugAliases(slug), [
      'dieu-khoan-su-dung',
      'terms-of-service',
      'terms',
    ]);
    assert.equal(resolveCanonicalLegalSlug(slug), 'dieu-khoan-su-dung');
  }

  assert.deepEqual(expandStaticSlugAliases('gioi-thieu'), ['gioi-thieu']);
  assert.equal(resolveCanonicalLegalSlug('gioi-thieu'), null);
});
