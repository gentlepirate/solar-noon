import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base 用相对路径：构建产物放任意路径下都能跑
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
});
