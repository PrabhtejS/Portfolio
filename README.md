# Prabhtej Sahni portfolio

A static, single-page portfolio. There are no frameworks, no npm dependencies and no build step. Vercel serves the files in `public/` as they are.

## Layout

```
vercel.json          Vercel config: no install/build, serve public/, security headers
public/
  index.html         The whole site (HTML, CSS and JS inline; fonts from Google Fonts)
  404.html           Shown for any missing page
  favicon.svg        Browser tab icon
  robots.txt         Lets search engines index the site
  images/
    headshot.jpg             Portrait in the hero (640 x 800, from LinkedIn)
    robot-competition.jpg    Still from the pick-and-place robot's autonomous-run video
    cfd/                     ANSYS Fluent renders from the stenosis case and data files
    lilly/                   Eli Lilly project: logo, team photo, enclosure render, exploded carousel
    life/                    Photos for About, Experience and Outside engineering
      hike-shortoff.jpg      Wide hiking photo (5:3)
      hike-spring.jpg        Drinking from a trail spring (4:3)
      hike-overlook-friends.jpg  Group photo at the overlook (shown 4:5)
      half-marathon.jpg      Charlotte finish-line photo
      run-medals.jpg         Medal photo after the race (4:3)
      run-club.jpg           Engineering Run Club at Grigg Hall
      bouldering.jpg         Bouldering wall
      bmes.jpg               BMES conference photo (About)
      merz-interns.jpg       Merz intern group (Experience)
  downloads/         Poster, design review, CAD and CFD packages linked from the project write-ups
```

## Downloads

The project write-ups link to these files. Each zip has its own README inside. `vercel.json` serves everything in `downloads/` as an attachment, so these links save the file instead of opening it.

| File | Size | What it is |
|---|---|---|
| `public/downloads/lilly-inspect-expo-poster.pdf` | 0.8 MB | Senior design expo poster (48 × 36 in) |
| `public/downloads/lilly-inspect-preliminary-design-review.pdf` | 1.6 MB | Preliminary design review deck, 19 slides |
| `public/downloads/lilly-inspect-carousel-cad.zip` | 18 MB | SolidWorks carousel sub-assembly |
| `public/downloads/lilly-inspect-full-assembly-cad.zip` | 32 MB | SolidWorks full machine, carousel and enclosure |
| `public/downloads/stenosis-cfd-model-files.zip` | 1.5 MB | Artery geometry (STEP, IGES, SolidWorks), Fluent Meshing workflow, inlet waveform, Fluent result renders |

GitHub's browser upload stops at 25 MB per file, so upload `lilly-inspect-full-assembly-cad.zip` with GitHub Desktop (it handles files up to 100 MB). If a download is missing, its button shows the 404 page.

## Strava link

The Strava profile URL (`https://www.strava.com/athletes/1620803551`) appears three times in `public/index.html`: under Running, in the Contact links and in the footer. To change it, search for `strava.com/athletes` and replace all three.

## Résumé

The Contact section has a hidden "Résumé (PDF)" link. To turn it on:

1. Save the résumé as `public/resume.pdf`.
2. In `public/index.html`, find `id="resume-link"` and delete the word `hidden` on that line.

## Photos

To swap a photo, replace the file in `public/images/` (or `public/images/life/`) with one of the same name and shape. The portrait should stay 4:5 and the hiking photo 5:3.

## Editing

Edit `public/index.html`, commit, and push. Vercel redeploys automatically on every push to `main`, usually within a minute.

## Vercel settings

`vercel.json` sets everything, so the defaults on Vercel's import screen are fine:

- Framework Preset: Other
- Build Command: none
- Output Directory: `public` (set in `vercel.json`)
- Install Command: none (set in `vercel.json`)
