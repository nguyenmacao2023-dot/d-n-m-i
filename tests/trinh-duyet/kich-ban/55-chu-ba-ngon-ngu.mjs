// Chữ và số trên màn chính theo đúng ngôn ngữ đang chọn.
export default [
  // Máy giả trả tỷ giá thật dạng: người đọc tiếng Trung, tiếng Anh hiểu "3.180" là ba phẩy một tám.
  ...[['vi', /1 MOP = \d{1,3}(\.\d{3})+đ/], ['zh-CN', /1 MOP = \d{1,3}(,\d{3})+ VND/], ['en', /1 MOP = \d{1,3}(,\d{3})+ VND/]].map(([lang, shape]) => [`tiền Việt ở dòng tỷ giá trang Chợ viết theo ${lang}`, async (x) => {
    const page = await x.open('#/', { lang });
    await x.until(async () => shape.test(await page.locator('#main').innerText()), `Trang Chợ (${lang}) không có tỷ giá dạng ${shape}`);
  }]),
];
