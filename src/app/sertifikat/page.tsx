import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import type { Metadata } from 'next';
import SertifikatGrid from '@/components/SertifikatGrid';

// ISR: render ulang paling cepat tiap 3600 detik, bukan per request.
// Menghemat Fluid Active CPU Vercel; konten baru tampil maks 3600 detik setelah terbit.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Sertifikat Zakaria Mujur Prasetyo | ZekkTech',
  description: 'Koleksi sertifikat, lisensi, dan pencapaian profesional Zakaria Mujur Prasetyo (Zekktech) di bidang teknologi dan software development.',
  alternates: {
    canonical: '/sertifikat',
  },
  openGraph: {
    title: 'Sertifikat Zakaria Mujur Prasetyo | ZekkTech',
    description: 'Koleksi sertifikat, lisensi, dan pencapaian profesional Zakaria Mujur Prasetyo (Zekktech) di bidang teknologi dan software development.',
    url: '/sertifikat',
    type: 'website',
  },
  twitter: {
    title: 'Sertifikat Zakaria Mujur Prasetyo | ZekkTech',
    description: 'Koleksi sertifikat, lisensi, dan pencapaian profesional Zakaria Mujur Prasetyo (Zekktech) di bidang teknologi dan software development.',
  },
};

interface Certificate {
  id: string;
  title: string;
  issuer: string;
  date: string;
  image_url: string;
  cert_url: string;
  section: string;
}

async function getCertificates(): Promise<Certificate[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) return [];
    const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
    const supabase = createPublicSupabaseClient();
    const { data } = await supabase
      .from('certificates')
      .select('*')
      .order('date', { ascending: false });
    return (data as Certificate[]) ?? [];
  } catch {
    return [];
  }
}

export default async function SertifikatPage() {
  const certs = await getCertificates();

  return (
    <main className="min-h-screen bg-[var(--bg-primary)] transition-colors duration-300">
      <Navbar />
      <div className="max-w-6xl mx-auto px-6 py-12 md:py-20">
        <SertifikatGrid certificates={certs} maxItems={999} showViewAll={false} title="Semua Sertifikat" />
      </div>
      <Footer />
    </main>
  );
}

