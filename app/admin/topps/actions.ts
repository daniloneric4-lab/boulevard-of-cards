'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

// Vlasnik dodaje sliku kutiji sa Topps kalendara ili Topps NOW kartici.
export async function setToppsImage(form: FormData) {
  const supabase = await createClient();
  const kind = String(form.get('kind'));
  const id = String(form.get('id'));
  const file = form.get('image') as File | null;
  if (!file || !file.size || file.size > 5 * 1024 * 1024) return;
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `topps/${kind}-${id}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type, upsert: true });
  if (error) return;
  if (kind === 'box') await supabase.from('releases').update({ image_url: path }).eq('id', id);
  else await supabase.from('topps_now').update({ image_path: path }).eq('id', id);
  revalidatePath('/admin/topps');
  revalidatePath('/lista-zelja');
  revalidatePath('/izvlacenja');
}

// Sakrij ili vrati Topps NOW karticu na sajtu
export async function toggleToppsNow(form: FormData) {
  const supabase = await createClient();
  await supabase.from('topps_now').update({ is_visible: form.get('show') === '1' }).eq('id', String(form.get('id')));
  revalidatePath('/admin/topps');
  revalidatePath('/lista-zelja');
}
