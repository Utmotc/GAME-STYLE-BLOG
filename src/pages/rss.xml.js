import rss from '@astrojs/rss';
import { getPosts, postHref } from '../lib/posts';
import { site } from '../data/site';

export async function GET(context) {
  const posts = await getPosts();

  return rss({
    title: `${site.name} · ${site.tagline}`,
    description: site.description,
    site: context.site ?? 'https://example.com',
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description,
      link: postHref(post),
      categories: [post.data.category, ...post.data.tags],
      author: site.author,
    })),
    customData: '<language>zh-CN</language>',
  });
}