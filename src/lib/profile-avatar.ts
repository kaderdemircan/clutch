import { getSupabase } from '@/lib/supabase';

const bucket = 'profile-avatars';

function avatarFolderUrl(userId: string) {
  const { data } = getSupabase().storage.from(bucket).getPublicUrl(`${userId}/`);
  return data.publicUrl.replace(`/object/public/${bucket}/`, `/object/authenticated/${bucket}/`);
}

function avatarFilename(url: string | null, folderUrl: string) {
  const filename = url?.startsWith(folderUrl) ? url.slice(folderUrl.length) : '';
  return /^\d+-[a-z0-9]+\.jpg$/.test(filename) ? filename : '';
}

export function avatarRequestHeaders(uri: string, userId: string, accessToken: string) {
  if (!avatarFilename(uri, avatarFolderUrl(userId))) return undefined;
  return {
    apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
    Authorization: `Bearer ${accessToken}`,
  };
}

export async function saveProfileAvatar(userId: string, image: ArrayBuffer | null) {
  const supabase = getSupabase();
  const storage = supabase.storage.from(bucket);
  const { data: profile, error: readError } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', userId)
    .single();
  if (readError) throw readError;

  const oldUrl: string | null = profile.avatar_url;
  const folderUrl = avatarFolderUrl(userId);
  const oldFilename = avatarFilename(oldUrl, folderUrl);
  let newPath: string | undefined;
  let avatarUrl: string | null = null;

  if (image) {
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    newPath = `${userId}/${filename}`;
    const { error } = await storage.upload(newPath, image, {
      contentType: 'image/jpeg',
      cacheControl: '0',
    });
    if (error) throw error;
    avatarUrl = folderUrl + filename;
  }

  const update = supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', userId);
  const checkedUpdate = oldUrl === null ? update.is('avatar_url', null) : update.eq('avatar_url', oldUrl);
  const { data, error, status } = await checkedUpdate.select('avatar_url').maybeSingle();

  if (error || !data) {
    // A failed connection can lose the response after the database commits the new URL.
    if (newPath && (!error || (status >= 400 && status < 500))) {
      await storage.remove([newPath]);
    }
    throw new Error(error?.message ?? 'Your photo changed on another device. Try again.');
  }

  if (oldFilename) {
    await storage.remove([`${userId}/${oldFilename}`]);
  }
  return avatarUrl;
}
