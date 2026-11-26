import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    category: z.string(),
    tags: z.array(z.string()).default([]),
    cover: z.enum(['grid', 'enso', 'stack']).default('enso'),
    coverGlyph: z.string().default('余'),
    coverNote: z.string().optional(),
    coverLines: z.array(z.string()).optional(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    // Content type: Open-source GitHub Project vs Regular Blog Article
    contentType: z.enum(['project', 'article']).default('project'),
    // RPG Quest metadata
    questId: z.string().default('Q-01'),
    questType: z.enum(['MAIN QUEST', 'SIDE QUEST', 'LORE QUEST', 'CRAFT QUEST', 'SECRET BOSS']).default('MAIN QUEST'),
    rank: z.enum(['S', 'A', 'B']).default('A'),
    stars: z.number().min(1).max(5).default(3),
    level: z.string().default('LV.02'),
    area: z.string().default('ALCHEMY FORGE'),
    areaCn: z.string().default('开源工坊'),
    icon: z.string().default('scroll'),
    expReward: z.number().default(120),
    goldReward: z.number().default(50),
    dropItem: z.string().default('rune-reducer'),
    dropItemName: z.string().default('减法圣徽'),
    bossId: z.string().default('feature-creep'),
    npcIntro: z.string().optional(),
    secret: z.boolean().default(false),
  }),
});

export const collections = { posts };
