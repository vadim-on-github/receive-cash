import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    extensions: ['.jsx', '.js', '.tsx', '.ts'],
  },
  server: {
    proxy: {
      '/receive-cash/rc-be': 'http://localhost:80',
    },
  },
});
