import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { books, hasTake } from './src/books/library.ts'
import { listHtml, listJsonLd } from './src/books/list-html.ts'

/*
 * A VITE PLUGIN OF OUR OWN
 * A plugin is an object with a name and some "hooks": functions Vite calls
 * at certain moments. transformIndexHtml is called with each HTML page
 * before it's sent out, and whatever we return is used instead. So the
 * book list becomes part of the page itself, and is there even for a
 * visitor (or a search engine) that never runs our JavaScript.
 */
function bookList(): Plugin {
  const marker = '<!-- BOOK-LIST -->'
  return {
    name: 'book-list',
    transformIndexHtml(html) {
      // The About page goes through here too; it has no marker, so skip it.
      // Returning nothing means "leave this page as it is".
      if (!html.includes(marker)) return
      return {
        // () => ... instead of plain text: in replace(), a "$" in the new
        // text has a special meaning, and a take might contain one
        html: html.replace(marker, () => listHtml(books)),
        // Extra tags to add. This one is <script type="application/ld+json">
        // in the <head>. Browsers don't run that type; Google reads it.
        tags: [
          {
            tag: 'script',
            attrs: { type: 'application/ld+json' },
            children: listJsonLd(books),
            injectTo: 'head',
          },
        ],
      }
    },
    // Runs once when a build starts: a reminder in PowerShell of what's
    // still unwritten. It only warns, it doesn't stop the build.
    buildStart() {
      const missing = books.filter((b) => !hasTake(b))
      if (missing.length > 0)
        this.warn(`${missing.length} of ${books.length} books have no take yet`)
    },
  }
}

/*
 * Vite builds one page (index.html) unless told otherwise. A second
 * page, about/index.html, has to be listed here so it gets built too.
 * resolve(import.meta.dirname, ...) = the full path to the file, starting
 * from this config file's own folder.
 */
export default defineConfig({
  plugins: [bookList()],
  build: {
    // Vite warns about files over 500 kB. Ours is Three.js, which now loads
    // after the page, so we raise the limit just past it. If the warning
    // ever comes back, something new and big got in.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        about: resolve(import.meta.dirname, 'about/index.html'),
      },
    },
  },
})
