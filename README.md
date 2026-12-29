# Bookshelf.Ash

**A gothic library in the browser, holding the books I've read and my honest takes on them.**

### [Visit the library → bookshelf-ash.vercel.app](https://bookshelf-ash.vercel.app)

![Two gothic bookcases between stained glass windows, lit by a lantern and moonlight](docs/room.jpg)

Pick a book and it slides off the shelf, opens, flips through its pages, and a review card rises out of it. The card has my take in handwriting, a rating ticked in ink and a wax seal.

The rolled scroll on top of the left bookcase unrolls into the full list of books, grouped by category.

![An old parchment scroll listing every book with its rating and take](docs/scroll.jpg)

The small silver plaque at the bottom, with my name on it, leads to the About page: what I read, and what each wax seal means.

![The About page, with the library blurred behind it](docs/about.jpg)

On a phone, the library turns into a pile of books you can scroll through.

|                        The pile on a phone                         |                           A review card                            |
| :----------------------------------------------------------------: | :----------------------------------------------------------------: |
| <img src="docs/phone.jpg" alt="Pile of leather books" width="280"> | <img src="docs/card.jpg" alt="Wuthering Heights card" width="280"> |

## Why I made it

I wanted a New Year gift to myself: one complete project, live on the internet, about something I love. I also wanted to learn how a website really gets built, from the first commit to the live version. It took a little over two weeks in December 2026.

## Who did what

I built this with Claude, Anthropic's AI, and I'd rather say so plainly.

- **Mine:** the idea, the design and the decisions. I sketched the window, the bookcases, the review card and the phone pile, chose the fonts, colours and metals, and sent things back when they looked wrong. Every take and rating is my own.
- **Claude's:** most of the code and the solutions to the architecture problems below, explained to me lesson by lesson.
- **The process:** I typed the early lessons by hand and pasted the later ones. I ran every branch, pull request and merge myself.

## Built with

- **Three.js** for the 3D room
- **TypeScript and Vite**, with no framework
- **HTML and CSS** for the review cards, the book list and the phone version
- **GitHub Actions** to lint, type-check and build every pull request, and gitleaks to look for leaked secrets
- **Vercel** for previews and hosting

There are no 3D model files or photo textures. The shapes are made in code, and the wood, leather and stained glass are painted in code too.

## How it was built

1. **The pipeline first.** Before there was anything to see, the repo had a protected `main` branch, automatic checks, a preview for every pull request and a coming-soon page.
2. **Two plain boxes.** The first bookcases were exactly that. Then came arches, shelves and random leather books.
3. **Making it look real.** Wood grain, rounded edges, shadows, and warm lantern light against cold moonlight.
4. **The gothic room.** The stained glass window from my own drawing, carved bookcases, velvet curtains and silver metalwork.
5. **Books you can pick up.** Real titles on the spines, books that react to the mouse, and the review cards.
6. **The way out of the 3D.** The scroll with the full list, the About page, and a version for search engines and screen readers.
7. **The book opening, and the phone pile.** The last two big pieces, both from my sketches.

## The design problems

- **It looked artificial.** The first versions had sharp edges, flat colours and even light. Rounded corners, uneven books, grain and two different light sources made the biggest difference.
- **The window wasn't what I drew.** It took several tries, until every line was traced from my drawing instead of guessed. The whole room then followed the window: its silver became the metal everywhere, and its four-point star is carved into the bookcases.
- **"Speechless" isn't a score.** Some books don't fit on a scale from "Don't touch it" to "Best read of your life". For those, all the boxes stay empty and the word is scrawled across them.
- **The phone version changed three times.** First it was a "turn your phone sideways" message, then two bookcases stacked on top of each other, and finally a pile of books lying flat, so you can read the titles without tilting your head.
- **The room looked wrong with fewer books.** When I cut the list down to the books I had something to say about, the titled ones lined up in a neat column. Now they're scattered between the untitled ones, the way a real shelf looks.

## The architecture problems

- **Search engines and screen readers can't read a 3D scene.** The books live in one file, `books.json`. The build turns it into a normal HTML list and structured data, and the 3D room reads the same file. One source, so they can't disagree.
- **Three.js is heavy.** It loads after the page itself, and upright phones never download it, because the pile is only HTML and CSS.
- **Thin books are hard to click.** Each reviewed book has an invisible box around it, a little bigger than the book, and that's what the mouse or finger hits.
- **The scroll stuttered.** The room was still being drawn behind it. Now the 3D pauses while a list or a card is open.
- **Not everyone can or wants to see the animation.** There's a version without 3D for browsers that can't run it, the books can be reached with a keyboard, and the motion is cut down for people who ask their device for less.
- **Not every fix is worth keeping.** Building the room in small steps was meant to make loading smoother. It gained about three points in Lighthouse, too little for the extra code, so it was dropped.

## What's next

This version stays as it is, as the first edition. The next one starts in 2027.

— Ash
