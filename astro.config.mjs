import { defineConfig } from 'astro/config';

// 部署后如果换成自己的域名，把 site 改成 https://your-domain.com
export default defineConfig({
  site: 'https://example.com',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
  vite: {
    server: {
      host: '127.0.0.1',
    },
  },
});