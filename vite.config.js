import fs from 'node:fs';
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

const rewriteHandler = (req, _res, next) => {
  // 二维码会带 ?<código>，只比 pathname，别整串比
  const url = new URL(req.url, 'http://localhost');
  if (pageRewrites[url.pathname]) {
    req.url = `${pageRewrites[url.pathname]}${url.search}`;
  }
  next();
};

const antiFakeRewrite = {
  name: 'anti-fake-query-rewrite',
  configureServer(server) {
    server.middlewares.use(rewriteHandler);
  },
  configurePreviewServer(server) {
    server.middlewares.use(rewriteHandler);
  },
};

// Vercel 先匹配静态文件、再走 rewrites，dist 里只要还留着 anti-fake-query/index.html，
// /anti-fake-query 就永远命中旧页。构建后把它删掉，源码里那份保持原样。
const dropLegacyAntiFakePage = {
  name: 'drop-legacy-anti-fake-page',
  closeBundle() {
    fs.rmSync(path.resolve(__dirname, 'dist/anti-fake-query'), { recursive: true, force: true });
  },
};

export default defineConfig({
  plugins: [react(), antiFakeRewrite, dropLegacyAntiFakePage],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
