# Garden Blog

A phone-first gardening blog. It builds to plain files and runs free on GitHub Pages.

- `npm install`, then `npm run dev`: open http://localhost:8090/Garden-Blog/
- `npm test` and `npm run build`

| To change | Edit |
|---|---|
| Posts | `/admin/` on the site, or `src/posts/*.md` |
| Name, contact address | `src/_data/site.json` |
| Sections, their colours and words | `src/_data/sections.json` |
| Hero drawing | `/admin/art/` on the site, or `src/_data/hero.json` |

## Put it online

1. The repository must be public to use GitHub Pages on the free plan.
2. Settings → Pages → Source: **GitHub Actions**.
3. Push to `main`. Every push, and every save in the admin page, builds the site again.

The posts are the database: one Markdown file each, with the full history in Git. Photos go to `src/uploads`.
The admin page works with a GitHub key limited to this repository (Contents: read and write). Never put the key in a file here.

The hero drawing and post covers are explained in `docs/art-philosophy.md`. Fonts: Familjen Grotesk and Figtree, SIL Open Font License.
