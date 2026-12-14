/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * فشرده‌سازی عکس در مرورگر پیش از ذخیره (برای جلوگیری از پر شدن حافظه مرورگر).
 * خروجی: رشته dataURL از نوع JPEG با ضلع بلند حداکثر maxSide.
 */
export const compressImage = (file: File, maxSide = 900, quality = 0.72): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('فقط فایل تصویر مجاز است.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تصویر معتبر نیست.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('پردازش تصویر ممکن نیست.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
