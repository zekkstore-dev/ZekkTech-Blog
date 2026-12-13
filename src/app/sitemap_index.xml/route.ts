import { GET as getIndex } from '../sitemap.xml/route';

// ISR: render ulang paling cepat tiap 3600 detik, bukan per request.
// Menghemat Fluid Active CPU Vercel; konten baru tampil maks 3600 detik setelah terbit.
export const revalidate = 3600;

export async function GET() {
  return getIndex();
}
