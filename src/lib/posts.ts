import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

export async function getPosts(): Promise<Post[]> {
  return (await getCollection('posts'))
    .filter((post) => !post.data.draft)
    .sort((a, b) => {
      // Sort by questId (Q-01, Q-02, ...) so the RPG campaign flows naturally
      return a.data.questId.localeCompare(b.data.questId);
    });
}

export function postHref(post: Post): string {
  return `/posts/${post.id}/`;
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function readingTime(body: string | undefined): number {
  const clean = (body ?? '').replace(/```[\s\S]*?```/g, '');
  const density = (clean.match(/[\u4e00-\u9fff]/g) ?? []).length / 330;
  const latin = clean.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length / 220;
  return Math.max(1, Math.ceil(density + latin));
}

export function yearOf(date: Date): number {
  return date.getFullYear();
}
