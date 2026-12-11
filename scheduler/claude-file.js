// A file picked on a page, made ready for the `trip-file-reader` Edge Function
// to send to Claude: a PDF as it is, and a photo or screenshot made a JPEG no
// wider or taller than 2000 pixels, which is as much of one as Claude reads,
// each as base64 with its type. The Documents page's form and the trip
// editor's From a request both send files this way.
(() => {
  'use strict';

  const asBase64 = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

  const isPdf = file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');

  async function toSend(file) {
    if (isPdf(file)) return { type: 'application/pdf', file: await asBase64(file) };
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return { type: 'image/jpeg', file: await asBase64(jpeg) };
  }

  window.SchedulerClaudeFile = { toSend };
})();
