import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';

export async function GET(context: APIContext) {
  const posts = await getCollection('blog');
  const sortedPosts = [...posts].sort(
    (a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime()
  );

  return rss({
    title: 'Richard McKellar | AI Adoption & Commercial Funding Articles',
    description:
      'Practical guides by Richard McKellar on AI audits, AI agents in existing CRMs and ERPs, MCA underwriting automation, and scaling funding shops.',
    site: context.site || 'https://mckellar.dev',
    items: sortedPosts.map((post) => ({
      title: post.data.title,
      pubDate: new Date(post.data.date),
      description: post.data.description,
      link: `/blog/${post.id}`,
      author: `richard@mckellar.dev (${post.data.author})`,
      categories: [post.data.category, ...(post.data.tags || [])],
    })),
    customData: '<language>en-us</language>',
  });
}
