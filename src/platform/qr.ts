// QrTargetResolver / QrService (capítulo 14). Generación local del QR, sin HTTP
// ni parámetros personales: solo la URL exacta de la ficha aprobada.
import qrcode from 'qrcode-generator';
import { CATALOG, isValidCourseUrl } from '../content/catalog';

export function resolveTarget(courseId: string): string | null {
  const c = CATALOG.find((x) => x.id === courseId);
  if (!c || !isValidCourseUrl(c.url)) return null;
  return c.url; // preparado para devolver en el futuro una URL de registro propia
}

/** Devuelve un SVG con módulos enteros, corrección M y zona silenciosa de 4 módulos. */
export function renderQrSvg(url: string, size = 224): string | null {
  if (!isValidCourseUrl(url) || !CATALOG.some((c) => c.url === url)) return null;
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const total = n + 8;
    let path = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (qr.isDark(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="Código QR del curso">` +
      `<rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${path}" fill="#000000"/></svg>`;
  } catch {
    return null;
  }
}
