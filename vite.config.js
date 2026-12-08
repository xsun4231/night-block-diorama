import { defineConfig } from 'vite';

function moduleGlobRefresh() {
  return {
    name: 'module-glob-refresh',
    configureServer(server) {
      const refresh = (file) => {
        if (!/[\\/]src[\\/](world|sim|camera|ui)[\\/][^\\/]+\.js$/.test(file)) return;
        for (const mod of server.moduleGraph.idToModuleMap.values()) {
          if (mod.file && mod.file.endsWith('/src/core/app.js')) server.moduleGraph.invalidateModule(mod);
        }
      };
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [moduleGlobRefresh()],
  server: { host: '127.0.0.1', port: 5173, hmr: false },
  preview: { host: '127.0.0.1', port: 4173 },
  optimizeDeps: { noDiscovery: true, include: [] },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
