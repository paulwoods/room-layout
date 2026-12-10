import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Agent worktrees live under .claude/; their copies of the tests aren't ours.
  test: { exclude: [...configDefaults.exclude, '.claude/**'] },
})
