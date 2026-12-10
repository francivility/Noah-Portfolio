# Noah Hagad — Portfolio

Astro 7 · Tailwind CSS 4 · React Three Fiber · Lenis · Node.js (`@astrojs/node`) + nodemailer.
Every page is pre-rendered static HTML; only `/api/contact` runs on the Node.js server.

```bash
npm install
npm run dev                      # http://localhost:4321  (the contact API works in dev too)
npm run build                    # → dist/client (static) + dist/server (Node)
node ./dist/server/entry.mjs     # production server (PORT / HOST env vars; default 4321)
```

**Hosting:** any host that runs Node.js 22+ (Render, Railway, Fly.io, a VPS, …).
Set `GMAIL_USER` and `GMAIL_APP_PASSWORD` there (see *Contact form* below).

## Pages & navigation

| Link | Goes to |
| --- | --- |
| Home | `/#home` (hero) |
| Albums, hero **Explore Albums**, **All albums** | `/albums`: every photo book |
| About | `/#about` (portrait + resume) |
| Contact, hero **Get in Touch** | `/#contact` |

Same-page links scroll smoothly to the exact section. From `/albums`, About and Contact open the homepage and land on that section.
The homepage shows the **Top 3 featured albums**: albums with `"featured": true`, by `order`, at most 3. If no album is flagged, the first 3 by `order` are used. Empty places show as unlabeled book slots.

**Opening an album:** clicking a 3D book (the showcase card, **Open Album**, or a book on `/albums`) swings its cover open into a full-bleed **scrolling gallery**. Every photo is shown raw: whole, uncropped, unframed, in its original aspect ratio, with no text on it. Click a photo for a full-screen lightbox (← / → / swipe, Esc to go back). The gallery header (title, photo counter, close) sits above the photos and never overlaps them.

## Content rule

The site shows **only** what Noah's resume says and the photos and album names the client provides.
Nothing is invented: no placeholder albums, captions, quotes, gear or bios.

* Resume text lives in `src/data/site.ts`, copied verbatim from the resume.
* Photo details in the lightbox (camera, lens, exposure, date) are read from the photo's own **EXIF** data. A photo without EXIF shows nothing.

## Adding an album (one at a time)

Each album needs two things with the **same name**:

```
src/content/albums/laguna-beach.json      ← the album's name
src/assets/albums/laguna-beach/           ← its photos
```

1. Create the folder `src/assets/albums/<album-name>/` (lowercase, dashes, e.g. `my-next-album`).
2. Drop the photos in. They appear in the gallery **in filename order**, so name them `01.jpg`, `02.jpg`, … to control the order.
   Astro resizes and converts them to WebP automatically, so full-size camera files are fine.
   > iPhone **HEIC** files aren't supported. Export them as JPG first.
3. Create `src/content/albums/<album-name>.json`:

   ```json
   {
     "title": "LAGUNA BEACH",
     "order": 1,
     "featured": true,
     "cover": "cover.jpg"
   }
   ```

   * `title`: the album name, shown exactly as written.
   * `order`: position on the shelf and in the showcase (1 = first).
   * `featured` (optional): `true` puts the album in the homepage Top 3 showcase (at most 3).
   * `cover` (optional): the file used for the book cover (e.g. a designed title card). It is not repeated in the gallery. Without it, the first photo is the cover and also stays in the gallery.
   * `location` (optional): where it was shot. It appears in the showcase and on the card badge.
   * `backdrop` (optional): the photo that fills the homepage showcase background (defaults to the cover).

An album only appears once its folder contains photos.

**Share a specific album:** `/albums?album=laguna-beach` opens that album on page load. Add `&page=3` to jump to photo 3.

## Album 1 — LAGUNA BEACH (added)

| File | Source |
| --- | --- |
| `cover.jpg` | "Moments in Laguna Beach, California" title image (book cover) |
| `01.jpg` … `05.jpg` | the five photos, in the order sent |

## Album 2 — Manila Landscape (added)

| File | Source |
| --- | --- |
| `01.png` … `06.jpg` | the six photos, in the order sent. The first (ferris wheel) is also the book cover |
| `backdrop: 05.jpg` | the museum-statue shot fills the homepage showcase background |

No location is set because none was provided. Add `"location": "…"` to `src/content/albums/manila-landscape.json` to show one on the showcase badge.
The camera details, and the showcase date range "Apr 2025 – Jun 2026", come from the photos' EXIF data. `01.png` has no EXIF, so its lightbox shows none.

## Album 3 — Dallas Arboretum (added)

| File | Source |
| --- | --- |
| `cover.jpg` | "Dallas Arboretum — A Photography Series" title image (book cover only, not repeated in the gallery) |
| `01.jpg` … `07.jpg` | the seven photos, in the order sent |
| `backdrop: 04.jpg` | the lighthouse sunset fills the homepage showcase background and the card |

No location is set because none was provided. The showcase date "Jun 2024" and the three cameras (NIKON COOLPIX S2700, FUJIFILM X-T200, Canon EOS M200) come from the photos' EXIF data.

## Portrait

`src/assets/portrait/portrait.jpg` (the first image in that folder is used). It appears next to the resume in the About section.

## Contact form → Noah's Gmail (Node.js backend)

The form has exactly **Name, Email, Message**. **Only `@gmail.com` addresses are accepted.** This is checked in the browser for instant feedback, and enforced again on the server in `POST /api/contact`.
The rule (`src/lib/validate.ts`): the domain must be exactly `gmail.com` (Yahoo, Outlook, googlemail.com and custom domains are rejected). The username must follow Gmail's own rules: 6–30 letters, digits or dots, with an optional `+tag`.
The endpoint also has a bot honeypot and a rate limit of 5 messages per 10 minutes per IP. It sends the message with nodemailer through Gmail SMTP, and **Reply** in Gmail answers the visitor directly.

Setup (about 2 minutes):

1. On Noah's Google account, turn on **2-Step Verification**: <https://myaccount.google.com/security>
2. Create an **App password**: <https://myaccount.google.com/apppasswords>. Name it "Portfolio" and copy the 16 characters.
3. `cp .env.example .env`, then fill in:
   ```
   GMAIL_USER=noahhagad25@gmail.com
   GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
   CONTACT_TO=noahhagad25@gmail.com      # optional; defaults to the resume email
   ```
4. On the production host, set the same three variables as environment variables.

Without credentials, the API answers with a clear message asking visitors to email Noah directly. It never fails silently.

## Where things live

| Feature | File |
| --- | --- |
| Resume content (verbatim) | `src/data/site.ts` |
| Hero: NOAH HAGAD on depth planes (trees behind and in front) + glass clovers | `src/components/Hero.astro`, `src/components/three/HeroClover.tsx`, `CloverSculpture.tsx` |
| 3D photo books on the `/albums` shelf | `src/components/albums/PhotoBook.tsx`, `src/styles/books.css` |
| Album gallery: cover swings open into a raw, full-bleed scrolling gallery + lightbox (neutral palette) | `src/components/albums/AlbumGallery.tsx`, `src/styles/gallery.css` |
| Photography stats: albums, photographs and featured collections, all computed from the album files | `src/components/StatsBar.astro` |
| Top 3 albums: cinematic split-showcase (Ken Burns backdrops, staggered details, spring 3D book cards, word-safe titles) | `src/components/albums/AlbumShowcase.tsx`, `src/styles/showcase.css` |
| All albums shelf (`/albums`) | `src/components/Albums.astro`, `src/pages/albums.astro` |
| Contact section / form / API | `src/components/Contact.astro`, `ContactForm.astro`, `src/pages/api/contact.ts`, `src/lib/validate.ts` |
| Botanical footer | `src/components/Footer.astro` |
| Shrinking navbar (collapses on scroll, opens on hover/tap/focus) | `src/components/Nav.astro` |
| Site-wide glowing particles + drifting multi-tone leaves | `src/components/Ambient.astro` |
| Minimal swaying corner grass tufts | `src/components/CornerTufts.astro` |
| Photographer quotes: borderless marquee at 60 px/s that pauses only on hover or touch | `src/components/QuotesCarousel.astro` |
| Noah's 3D animated closing quote | `src/components/ClosingQuote.astro` (used in the footer) |
| Mist-slate filigree + clover corner frames | `src/components/OrnateFrame.astro` (pages), `Ornate` in `PhotoBook.tsx` (books) |
| About: portrait + basic info, full profile behind "Know More" | `src/components/About.astro` |
| Photo discovery, EXIF, featured albums | `src/lib/media.ts` |
| Album schema | `src/content.config.ts` |
| Theme tokens, glass, spring button feedback | `src/styles/global.css` |
| Theme toggle, Lenis, section-link scrolling, parallax, reveal | `src/scripts/app.ts` |
| 5-leaf clover geometry (SVG + 3D) | `src/lib/clover.ts`, `src/components/CloverMark.astro` |

Extras: `?theme=light` or `?theme=dark` forces a theme. `prefers-reduced-motion` calms the clovers, showcase and gallery animations, and smooth scrolling.

## How the project was created

```bash
npm create astro@latest noah-hagad-portfolio -- --template minimal --install --no-git --yes
cd noah-hagad-portfolio
npx astro add react tailwind --yes
npm install three @react-three/fiber @react-three/drei lenis exifr @fontsource-variable/plus-jakarta-sans
npm install -D @types/three @types/node @astrojs/check typescript
npx astro add node --yes
npm install nodemailer && npm install -D @types/nodemailer
```

## Palette

**Site:** cool, muted greens only (evergreen charcoal and spruce in dark mode; misty white, cool pine, eucalyptus and sage in light mode) with crisp off-white and deep forest-green text.
**Yellow (`--sun`)** is an isolated micro-accent only: thin borders, indicator dots, active badges and hover rings. It is never blended with green, and it is never used as a glow or overlay.
The tokens live at the top of `src/styles/global.css`.

**Album gallery:** its own uniform neutral palette, matte charcoal (dark) or crisp white (light), the same for every album, with no green or yellow UI. Photographs are shown raw.

## Quotes and their sources

Every photographer quote was checked against a published source before it was added:

| Photographer | Quote | Source |
| --- | --- | --- |
| Ansel Adams | "There are always two people in every picture: the photographer and the viewer." | *Playboy* interview (D. Sheff), 1983 |
| Dorothea Lange | "The camera is an instrument that teaches people how to see without a camera." | *Dorothea Lange: A Photographer's Life*, 1978 |
| Henri Cartier-Bresson | "The picture-story involves a joint operation of the brain, the eye and the heart." | *The Decisive Moment*, 1952 |
| Sebastião Salgado | "It was a language that didn't need any translation because photography can be read in many languages." | TED Blog Q&A, 1 May 2013 |
| Fan Ho | "I consider photography as the art of light." | M+ museum video interview, 9 Nov 2017 |
| Diane Arbus | "A photograph is a secret about a secret. The more it tells you, the less you know." | *Diane Arbus: Revelations*, 2003 |

Annie Leibovitz was considered, but none of her quotes could be checked against a primary source, so Diane Arbus is used instead.
Noah's closing quote, as supplied by the client: "Every shutter click is a translation of a feeling that ran out of words." — Noah Hagad.
