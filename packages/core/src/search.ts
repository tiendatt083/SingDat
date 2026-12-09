import type { Video } from '@karaoke/contracts';
export function canonicalQuery(value: string): string { return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi'); }
export function accentFold(value: string): string { return canonicalQuery(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'); }
export function karaokeQuery(q: string, variant = 'all'): string {
  const normalized = canonicalQuery(q);
  const base = /(?:^|\s)karaoke(?:\s|$)/iu.test(normalized) ? normalized : `${normalized} karaoke`;
  const suffix = ({ male: 'tone nam', female: 'tone nữ', duet: 'song ca', beat: 'beat' } as Record<string,string>)[variant];
  return suffix && !accentFold(base).includes(accentFold(suffix)) ? `${base} ${suffix}` : base;
}
export function localVariant(items: readonly Video[], variant = 'all', q = ''): Video[] {
  const words = accentFold(q).split(' ').filter(Boolean);
  return items.filter(item => {
    const title = accentFold(item.title);
    const text = title + ' ' + accentFold(item.channel);
    if (!words.every(word => text.includes(word))) return false;
    if (variant === 'all') return true;
    return ({ male: /\b(?:tone|tong|giong) nam\b/, female: /\b(?:tone|tong|giong) nu\b/, duet: /\bsong ca\b/, beat: /\bbeat\b/ } as Record<string,RegExp>)[variant]?.test(title) ?? false;
  });
}
export function localPage<T>(items: readonly T[], page = 0): readonly T[] {
  if (!Number.isInteger(page) || page < 0) throw new Error('INVALID_LOCAL_PAGE');
  return items.slice(page * 10, (page + 1) * 10);
}

