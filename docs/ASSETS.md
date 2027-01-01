# Pictures and fonts

| Files                                                                | What                                                                  | From                                                                                                                    |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `public/films/<film>/poster.webp`, `wide.webp`, `screen.webp`        | Poster, wide still, and the strip that runs on the screen of the hall | [The Movie Database](https://www.themoviedb.org), made smaller with `tools/film.mjs`. The rights belong to the studios. |
| `public/films/<film>/seat.webp`, `og.jpg`                            | The film seen from seat F12, for pages and for previews in chats      | `tools/stills.mjs`, from our own 3D hall                                                                                |
| `public/views/hall.webp`, `public/og.jpg`                            | The hall with its lights on                                           | `tools/stills.mjs`                                                                                                      |
| `public/food/*.webp`                                                 | Food, drinks and tickets for the menu and the offers                  | Own models, built and lit by `art/food.py` in Blender. The printed paper on them comes from `art/paper.mjs`.            |
| `public/mist.webp`                                                   | Mist between the hills                                                | `tools/mist.mjs`, calculated                                                                                            |
| `src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `public/icons/` | The sun behind the mist                                               | Own drawing, sizes from `tools/icons.mjs`                                                                               |
| `docs/*.webp`                                                        | Pictures of the site for the README                                   | The site itself                                                                                                         |

The site uses pictures from TMDB but is not endorsed or certified by TMDB. Before the site goes live, the cinema should ask its distributors for the official pictures.

Fonts: [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) and [Inter](https://fonts.google.com/specimen/Inter), both with the SIL Open Font License, served by the site itself.

No logos of Dolby or other companies are used. The sign of the site is our own drawing and not the logo of the cinema. Trailers are not in this repository: they are played from YouTube, from the channels of the studios, a director and a cinema chain.
