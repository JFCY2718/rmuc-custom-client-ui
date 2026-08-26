import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // 这些单测只覆盖纯函数（协议编解码 / 映射 / 校验 / 告警派生），
    // 不需要 DOM，也不接任何网络。
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
