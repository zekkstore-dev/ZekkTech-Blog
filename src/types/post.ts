export interface Post {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  cover_url: string | null;
  category: string;
  author_name: string;
  reading_time: number;
  featured: boolean;
  published: boolean;
  views?: number;
  created_at: string;
  updated_at: string;
}

export type PostInsert = Omit<Post, 'id' | 'created_at' | 'updated_at'>;
export type PostUpdate = Partial<PostInsert>;

export interface Comment {
  id: string;
  post_id: string;
  user_name: string;
  user_email?: string;
  content: string;
  is_approved?: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Proyeksi komentar publik untuk halaman artikel — sengaja TANPA user_email
 * agar alamat email pengomentar tidak pernah dikirim ke browser pengunjung.
 */
export interface PublicComment {
  id: string;
  post_id: string;
  user_name: string;
  content: string;
  created_at: string;
}
