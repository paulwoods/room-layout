import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

// In dev the Houses API runs inside Vite's own server, so `npm run dev` is the whole app.
const api: Plugin = {
  name: 'houses-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const { handleApi } = await server.ssrLoadModule('/server/api.ts')
      if (!(await handleApi(req, res))) next()
    })
  },
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), api],
  // The server build bundles pg in, so the image needs no node_modules; public/ belongs to the app's build only.
  ssr: isSsrBuild ? { noExternal: true } : {},
  build: { copyPublicDir: !isSsrBuild },
  // Agent worktrees live under .claude/; their copies of the tests aren't ours.
  test: { exclude: [...configDefaults.exclude, '.claude/**'] },
}))
