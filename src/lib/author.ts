/**
 * Identitas penulis ZekkTech untuk structured data dan tautan profil.
 * `@id` sama dengan yang dipakai di portofolio, Arah Karya Visual, dan Arahin Karier,
 * supaya mesin pencari membaca keempat situs sebagai orang yang sama.
 */
export const AUTHOR_NAME = 'Zakaria Mujur Prasetyo';
export const AUTHOR_URL = 'https://www.zakariamp.my.id';
export const AUTHOR_ID = `${AUTHOR_URL}/#person`;

export const AUTHOR_BUSINESSES = [
  {
    id: 'https://karier.arahin.biz.id/#organization',
    name: 'Arahin Karier',
    url: 'https://karier.arahin.biz.id',
    description: 'Editor CV ATS gratis dan jasa penulisan lamaran kerja.',
  },
  {
    id: 'https://karyavisual.arahin.biz.id/#organization',
    name: 'Arah Karya Visual',
    url: 'https://karyavisual.arahin.biz.id',
    description: 'Studio desain grafis, bumper acara, editing video, dan website.',
  },
];

const AUTHOR_ALIASES = ['Zakaria', 'Zakaria MP', 'ZakariaMP', AUTHOR_NAME];

export function isSiteAuthor(name: string) {
  return AUTHOR_ALIASES.includes(name.trim());
}

/** Node Person lengkap. `job` diisi dari pengaturan profil di admin. */
export function buildAuthorJsonLd(job = 'UI/UX Designer & Frontend Developer') {
  return {
    '@type': 'Person',
    '@id': AUTHOR_ID,
    name: AUTHOR_NAME,
    alternateName: ['ZakariaMP', 'Zekk', 'ZekkCode'],
    url: AUTHOR_URL,
    jobTitle: ['Founder & CEO', job],
    worksFor: AUTHOR_BUSINESSES.map((b) => ({
      '@type': 'Organization',
      '@id': b.id,
      name: b.name,
      url: b.url,
    })),
    sameAs: [
      'https://zekktech.biz.id/about',
      'https://github.com/ZekkCode',
      'https://www.linkedin.com/in/zakariamp',
      'https://www.instagram.com/zekksparow',
      'https://www.behance.net/zakariamp',
    ],
  };
}
