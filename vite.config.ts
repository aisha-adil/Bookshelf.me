import { resolve } from 'node:path'
import { defineConfig } from 'vite'

/*
 * Vite builds one page (index.html) unless told otherwise. A second
 * page, about/index.html, has to be listed here so it gets built too.
 * resolve(import.meta.dirname, ...) = the full path to the file, starting
 * from this config file's own folder.
 */
export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        about: resolve(import.meta.dirname, 'about/index.html'),
      },
    },
  },
})
