import './styles/style.css'
import './styles/about.css'
import '@fontsource/monsieur-la-doulaise'
import '@fontsource/im-fell-english'
import { RATING_LABELS, RATING_MEANINGS, RATING_ORDER } from './books/ratings'
import { sealSvg } from './books/seal'

/*
 * THE ABOUT PAGE
 * A plain page, no 3D. The only code it needs: the fonts, the styles,
 * and the rating list, built from books.ts and seal.ts so that a change
 * to a rating's name, meaning or seal shows up here and on the cards.
 */

const list = document.querySelector('#ratings')
if (list) {
  // .reverse() on a copy ([...]) so the best comes first on this page
  list.innerHTML = [...RATING_ORDER]
    .reverse()
    .map(
      (r) => `<li>
        ${sealSvg(r)}
        <div><h3>${RATING_LABELS[r]}</h3><p>${RATING_MEANINGS[r]}</p></div>
      </li>`,
    )
    .join('')
}
