import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const isBilibiliToy = process.env.VITE_BILIBILI_TOY === 'true';

function bilibiliToyHtmlPlugin(): Plugin {
  return {
    name: 'bilibili-toy-html-transform',
    transformIndexHtml(html) {
      if (!isBilibiliToy) return html;
      return html
        // Remove external Google Fonts links (external network requests are restricted in Toy sandbox)
        .replace(/<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/gi, '')
        // Remove Baidu Analytics third-party script
        .replace(/<script>\s*var _hmt[\s\S]*?<\/script>\s*/i, '')
        // Inject official Bilibili Toy SDK for safeArea support inside Bilibili App
        .replace(
          '</head>',
          '    <script src="//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script>\n  </head>'
        );
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), bilibiliToyHtmlPlugin()],
  build: {
    outDir: isBilibiliToy ? 'dist-bilibili' : 'dist',
    sourcemap: false
  },
  server: {
    port: 5173,
    host: true
  }
});
