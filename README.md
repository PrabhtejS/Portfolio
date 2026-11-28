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
    headshot.jpg     Portrait shown in the hero (640 x 800, from LinkedIn)
    robot-competition.jpg   Still from the pick-and-place robot's autonomous-run video
    cfd/             ANSYS Fluent renders from the stenosis case and data files
  downloads/         CAD and CFD packages linked from the project write-ups
```

## Downloads

The project write-ups link to these files. Each zip has its own README inside.

| File | Size | What it is |
|---|---|---|
| `public/downloads/lilly-inspect-carousel-cad.zip` | 18 MB | SolidWorks carousel sub-assembly |
| `public/downloads/lilly-inspect-full-assembly-cad.zip` | 32 MB | SolidWorks full machine, carousel and enclosure |
| `public/downloads/stenosis-cfd-model-files.zip` | 1.5 MB | Artery geometry (STEP, IGES, SolidWorks), Fluent Meshing workflow, inlet waveform, Fluent result renders |

GitHub's browser upload stops at 25 MB per file, so upload `lilly-inspect-full-assembly-cad.zip` with GitHub Desktop (it handles files up to 100 MB). If a download is missing, its button shows the 404 page.

## Photo

`public/images/headshot.jpg` is the LinkedIn profile photo, cropped to 4:5. To change it, replace that file with another 4:5 portrait (about 640 x 800 px) under the same name. If the file is missing, the hero shows a "PS" monogram instead.

## Editing

Edit `public/index.html`, commit, and push. Vercel redeploys automatically on every push to `main`, usually within a minute.

## Vercel settings

`vercel.json` sets everything, so the defaults on Vercel's import screen are fine:

- Framework Preset: Other
- Build Command: none
- Output Directory: `public` (set in `vercel.json`)
- Install Command: none (set in `vercel.json`)
