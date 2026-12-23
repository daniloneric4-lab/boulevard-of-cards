'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

/** Jedan klik: dodaj karticu iz spiska (ili upisan tekst) na listu želja. */
export async function quickWish(form: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const back = String(form.get('back') || '/lista-zelja');
  if (!user) redirect(`/prijava?next=${encodeURIComponent(back)}`);
  const catalogId = String(form.get('catalog_id') || '') || null;
  const releaseId = String(form.get('release_id') || '') || null; // kutija sa Topps kalendara
  const nowId = String(form.get('topps_now_id') || '') || null; // Topps NOW kartica
  const query = String(form.get('query') || '').trim().slice(0, 160) || null;
  if (!catalogId && !query && !releaseId && !nowId) return;
  let dup = supabase.from('wishlist').select('id', { count: 'exact', head: true }).eq('user_id', user.id);
  dup = releaseId ? dup.eq('release_id', releaseId) : nowId ? dup.eq('topps_now_id', nowId) : catalogId ? dup.eq('catalog_id', catalogId) : dup.eq('query', query!);
  const { count } = await dup;
  if (!count)
    await supabase.from('wishlist').insert({ user_id: user.id, catalog_id: catalogId, release_id: releaseId, topps_now_id: nowId, query: releaseId || nowId ? String(form.get('name') || '').slice(0, 160) || null : query, is_public: false });
  revalidatePath('/lista-zelja');
  revalidatePath('/kolekcija');
}
