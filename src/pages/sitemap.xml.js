import { getPosts, postHref } from '../lib/posts';

export async function GET(context) {
  const posts = await getPosts();
  const site = context.site ?? new URL('https://example.com');
  const paths = ['/', '/posts/', '/about/', ...posts.map((post) => postHref(post))];
  const urls = paths
    .map((path) => {
      const loc = new URL(path, site).toString();
      return `<url><loc>${loc}</loc></url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
}