import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 线上由 vercel.json 的 rewrites 把这两个路径指向静态页，本地 dev 没有那层，这里补上。
// /anti-fake-query 给的是新写的 COYOTE 页，不是 public/anti-fake-query 里那份旧 bundle。
const pageRewrites = {
  '/anti-fake-query': '/coyote-verify/index.html',
  '/anti-fake-query/': '/coyote-verify/index.html',
  '/anti-fake-query2': '/anti-fake-query2/index.html',
  '/anti-fake-query2/': '/anti-fake-query2/index.html',
};

const antiFakeRewrite = {
  name: 'anti-fake-query-rewrite',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      // 二维码会带 ?<código>，只比 pathname，别整串比
      const url = new URL(req.url, 'http://localhost');
      if (pageRewrites[url.pathname]) {
        req.url = `${pageRewrites[url.pathname]}${url.search}`;
      }
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), antiFakeRewrite],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
