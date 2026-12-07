import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// onnxruntime-web는 미리 묶지 않아야 개발 서버에서도 wasm 파일을 제자리에서 찾아요.
export default defineConfig({ base: process.env.BASE_PATH || '/', plugins: [react()], optimizeDeps: { exclude: ['onnxruntime-web'] } });
