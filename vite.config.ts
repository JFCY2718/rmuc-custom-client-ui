import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'protobuf', test: /node_modules[\\/](@protobufjs|protobufjs|long)[\\/]/ },
          ],
        },
      },
    },
  },
  server: { watch: { ignored: ['**/.tmp/**', '**/RMUC_CustomClient_2027-portable*/**', '**/src-tauri/target/**', '**/*.exe'] } },
  test: {
    // 这些单测只覆盖纯函数（协议编解码 / 映射 / 校验 / 告警派生），
    // 不需要 DOM，也不接任何网络。
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
