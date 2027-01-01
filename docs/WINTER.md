# Seasonal site

Edit `docs/season.json` on the branch used by GitHub Pages.

- `{"season":"auto"}` enables winter from December 15 through January 15.
- `{"season":"winter"}` forces winter.
- `{"season":"normal"}` restores the regular site.

Commit and push the change to the Pages publishing branch. Check Settings → Pages for the configured source branch and directory. No branch switch is needed for seasonal changes.

For local preview use a static HTTP server from `docs/` and append `?season=winter` or `?season=normal` to the URL. The query override affects only that visit and does not change the published configuration.

The snowman workshop supports clicking the snow or the Add snow button. Reduced-motion preferences disable falling snow and animation.
