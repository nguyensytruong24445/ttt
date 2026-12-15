import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function copyDirIfExists(src: string, dest: string) {
  if (fs.existsSync(src)) {
    fs.cpSync(src, dest, {recursive: true, force: true});
  }
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      {
        name: 'copy-static-spa-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }
          copyDirIfExists(path.resolve(__dirname, 'images'), path.resolve(distDir, 'images'));
          copyDirIfExists(path.resolve(__dirname, 'js'), path.resolve(distDir, 'js'));
          copyDirIfExists(path.resolve(__dirname, 'css'), path.resolve(distDir, 'css'));
        },
      },
    ],
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
