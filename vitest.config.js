import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 单元 / 组件测试配置（E2E 用 Playwright，见 playwright.config.js）
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: ['./src/test/setup.js'],
    globals: true,
    restoreMocks: true,
    // 纯函数测试跑在 node 环境；组件 / 交互测试在文件首行用 `// @vitest-environment jsdom` 单独指定
    environment: 'node',
  },
});
