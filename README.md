# tahafkh.github.io

Personal academic website of **Mohammad Taha Fakharian** — Ph.D. student at [OIST](https://www.oist.jp/), Machine Learning and Data Science Unit.

Live at **<https://tahafkh.github.io>**.

Built on the [al-folio](https://github.com/alshedivat/al-folio) v1.x starter, which is a thin Jekyll wrapper around versioned `al-*` gems. The upstream docs live in [`docs/`](docs/) and still apply.

## Where things live

| What you want to change              | File                                                            |
| ------------------------------------ | --------------------------------------------------------------- |
| Things on the shelves                | `_things/<string>/<shelf>/<name>.md`, see below                 |
| Words on the setar, and the shelves  | `_data/strings.yml`                                             |
| Home page intro, photo               | `_pages/home.html`, `assets/img/taha.jpg`                       |
| Papers                               | `_bibliography/papers.bib`                                      |
| News                                 | `_news/*.md` (one file each, `inline: true` for one-liners)     |
| Notes / blog posts                   | `_posts/YYYY-MM-DD-slug.md`                                     |
| CV                                   | **Overleaf** (`cv.tex`) — never `_data/cv.yml`, it is generated |
| Repos shown on `/repositories/`      | `_data/repositories.yml`                                        |
| Social links and Scholar ID          | `_data/socials.yml`                                             |
| Site title, favicon, feature toggles | `_config.yml`                                                   |

## Adding something

One thing is one small file, and its folder is its shelf. Say you record a song from Ocarina of Time on the ocarina. Put the recording in `assets/audio/`, then create `_things/sound/playing/song-of-storms.md`:

```yaml
---
title: Song of Storms
by: on the ocarina
src: /assets/audio/song-of-storms.m4a
added: 2027-02-01
---
One or two sentences, if there is something to say.
```

That is all. It stands on the Playing shelf as a tape, it opens at `/sound/#song-of-storms`, and search finds it. Because it has an `added` date, it also shows up in the news. Only `title` is required:

| Field             | What it does                                                                    |
| ----------------- | ------------------------------------------------------------------------------- |
| `by`, `year`      | Who and when. `when` replaces the year in the text ("about 1010")               |
| `fa`              | The Persian name                                                                |
| `size`            | Pages of a book, minutes of a film. It sets how big the thing is on the shelf   |
| `volumes`         | For a book in several volumes                                                   |
| `group`           | Puts things of one kind next to each other, under a small heading               |
| `order`           | Position: 1, 2, 3. Without any, things stand by year                            |
| `added`           | A date. The thing is then announced in the news                                 |
| `links`           | `- [Name, "https://..."]`, one per line                                         |
| `verse`           | Two half-lines of a Persian poem                                                |
| `songs`           | For a mixtape: one `["Song", "Artist", "A line about it"]` per song             |
| `src`             | A recording, played on the page                                                 |
| `live`, `caption` | A moving piece from `assets/js/shelves.js` beside the text, and a line below it |

A new shelf is one more line in `_data/strings.yml` plus a folder of the same name.

## Two things that will silently break the site

1. **`baseurl` must stay blank.** This is a GitHub _user_ site served from the domain root. Setting `baseurl: /al-folio` (the upstream default) makes every stylesheet and link resolve to `tahafkh.github.io/al-folio/...`, which 404s — the page renders as unstyled HTML.
2. **`Gemfile` and `_config.yml` are two lists that must agree.** A plugin listed in only one of them is inert, with no warning and no error.
3. **`_data/cv.yml` is generated — never edit it.** It is rebuilt from the Overleaf LaTeX project by `bin/cv_from_latex.py`, so hand edits are silently overwritten on the next sync. Edit the CV on Overleaf. The only exceptions are `summary`, `image` and `address`, which have no LaTeX source and are carried across each regeneration.

## Keeping the CV in sync with Overleaf

The Awesome-CV project on Overleaf is the single source of truth. After editing it there, run:

```bash
bin/sync-cv          # pull ../cv from Overleaf, regenerate _data/cv.yml, show the diff
bin/sync-cv --no-pull        # skip the fetch, use the checkout already on disk
bin/sync-cv ~/elsewhere/cv   # point at a different path
```

then review and commit.

**This runs locally rather than in CI, deliberately.** An Overleaf Git token authenticates as _you_ and grants read and write to **every project on your account**, not just this one. This repository is public. GitHub Actions secrets are encrypted and are never handed to pull requests from forks, so storing it would probably be fine — but "probably fine" is the wrong standard for a credential with that blast radius, to save one command on a document that changes a few times a year. Running it locally reuses the Overleaf credentials your git client already has, and no token ever leaves your machine.

The parser is deliberately strict: an unrecognised macro shape stops the run with an error rather than silently writing a half-parsed CV.

## Versions

Each big redesign has a tag: `site-v1` is the al-folio look, `site-v2` is the setar and the shelves. `site-v2.1` lets phones play the setar. `site-v2.2` gives phones a slim one. `site-v2.3` adds the mixtapes. To go back to one, without losing anything that came after:

```bash
git restore --source=site-v1 --staged --worktree .
git commit -m "Go back to site-v1"
git push
```

## Automation

| Workflow               | Does what                                                                         |
| ---------------------- | --------------------------------------------------------------------------------- |
| `deploy.yml`           | Builds and publishes to the `gh-pages` branch on every push to `main`             |
| `update-citations.yml` | Refreshes Google Scholar citation counts into `_data/citations.yml` (Mon/Wed/Fri) |
| `prettier.yml`         | Formatting check — run `npx prettier . --write` before pushing                    |

## Local development

Needs Ruby 3.3+ and Bundler.

```bash
bundle install
bundle exec jekyll serve   # http://localhost:4000
```

Note: unlike the upstream template, **do not** pass `--baseurl /al-folio`.

## License

Site content © Mohammad Taha Fakharian. The al-folio starter is MIT licensed — see [`LICENSE`](LICENSE).
