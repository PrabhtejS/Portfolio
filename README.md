# Prabhtej Sahni portfolio

A static portfolio: a home page plus one page per project. There are no frameworks, no npm dependencies and no build step. Vercel serves the files in `public/` as they are.

## Layout

```
vercel.json          Vercel config: no install/build, serve public/, clean URLs, security headers
api/
  likes.js           Serverless function behind the like buttons (/api/likes). See "Likes" below
public/
  index.html         Home: hero and results, About, the Projects list (one card per project), Experience, Outside engineering, Contact
  work/              One page per project; Vercel's clean URLs serve work/lilly.html at /work/lilly
    lilly.html             Syringe inspection carousel for Eli Lilly
    arterial-flow.html     Arterial flow (CFD) study: v2 results at peak flow, the BMES CMBE 2027 poster, flow-field viewer, OSI maps, checks
    humidity-sensor.html   Undergraduate research: DIW-printed humidity sensor, with the poster
    meniscal-root.html     Meniscal root repair FE study (Orthopedic Biomechanics final project): results, Ansys plots,
                           model, the nine cases, how it was solved, discussion, limits, files and references
    robot.html             Pick and Place Robotic Arm (Junior Design, first place): controls, wiring diagram, code, mechanism, calculations
    design-notebook.html   Nine coursework design problems
  assets/
    site.css         All styles, shared by every page
    site.js          Shared behavior: stat count-up and highlights, scroll reveals, the Projects menu in the top bar,
                     the Lilly carousel animation, the CFD field tabs (with the sliding pill), magnetic buttons,
                     the poster button that turns into a progress bar, likes, the search in the top bar, and the
                     full-screen poster viewer (any link with data-zoom opens its image there, with zoom and drag;
                     set data-zoom-w and data-zoom-h to the full image's size, data-zoom-dl to the PDF)
  404.html           Shown for any missing page
  favicon.svg        Browser tab icon: white PS on the dark rounded square, drawn as outlines so it looks the same everywhere
  favicon.ico        Same icon as a 32 px fallback for browsers that skip SVG icons
  apple-touch-icon.png   180 px icon for iPhone and iPad home screens
  robots.txt         Lets search engines index the site
  images/
    headshot.jpg             Portrait in the hero (800 x 1000, studio headshot)
    robot-competition.jpg    Older robot still (no longer used on the site)
    robot/                   Robot photo cropped to the arm, the joystick controller exploded view, and exploded renders from the FDR
    research/                Humidity sensor: the DIW printer (also the home card image), printing and droplet photos from the poster deck,
                             the poster itself and its results panel, and four figures cropped from the open-access Polymer paper (CC BY-NC 4.0)
                             humidity-sensor-poster-full.jpg is the poster at 4800 x 3840 for the full-screen viewer
    cfd/                     First-round (v1) Fluent renders. No longer shown on the site
    cfd2/                    v2 renders at peak flow: vel_, path_ and wss_ for 00/30/70/90, the 90% close-up and 3D view,
                             the OSI maps, the poster preview, poster-full.jpg (the poster at 100 dpi, 4800 x 3600,
                             for the full-screen viewer) and card-jet.jpg (home card)
    meniscus/                Ansys Mechanical exports for the meniscal root study: setup views, contact pressure and hoop stress
                             on fixed scales, intact vs. tear, repair deformation, and the home card image
    lilly/                   Eli Lilly project: logo, team photo, enclosure render, exploded carousel, and the expo poster
                             (expo-poster-preview.jpg, and expo-poster-full.jpg at 4800 x 3600 for the full-screen viewer)
    notebook/                CAD, FEA, hand-calc and drawing images taken from the coursework e-portfolio PDFs
    life/                    Photos for About, Experience and Outside engineering
      hike-shortoff.jpg      Wide hiking photo (5:3)
      hike-spring.jpg        Drinking from a trail spring (4:3)
      hike-overlook-friends.jpg  Group photo at the overlook (shown 4:5)
      half-marathon.jpg      Charlotte finish-line photo
      run-club.jpg           Engineering Run Club at Grigg Hall
      bouldering.jpg         Bouldering wall
      bmes.jpg               BMES conference photo (About)
      merz-interns.jpg       Merz intern group (Experience)
      merz-team.jpg          With coworkers in Merz shirts (Experience, 3:4)
  downloads/         Poster, design review, CAD and CFD packages linked from the project pages
```

Old links to the one-page layout (`/#lilly`, `/#cfd`, `/#robot`, `/#knee`, `/#sophomore` and the notebook entry ids) redirect to the matching project page.

## Downloads

The project write-ups link to these files. Each zip has its own README inside. `vercel.json` serves everything in `downloads/` as an attachment, so these links save the file instead of opening it.

| File | Size | What it is |
|---|---|---|
| `public/downloads/lilly-inspect-expo-poster.pdf` | 0.8 MB | Senior design expo poster (48 × 36 in) |
| `public/downloads/lilly-inspect-preliminary-design-review.pdf` | 1.6 MB | Preliminary design review deck, 19 slides |
| `public/downloads/lilly-inspect-carousel-cad.zip` | 18 MB | SolidWorks carousel sub-assembly |
| `public/downloads/lilly-inspect-full-assembly-cad.zip` | 32 MB | SolidWorks full machine, carousel and enclosure |
| `public/downloads/stenosis-cfd-bmes-poster.pdf` | 1.1 MB | BMES CMBE 2027 poster (48 × 36 in), Effect of Stenosis Severity on Pulsatile Flow Past an Eccentric Coronary Plaque |
| `public/downloads/stenosis-cfd-model-files.zip` | 1.5 MB | First-round artery geometry (STEP, IGES, SolidWorks), Fluent Meshing workflow, inlet waveform, Fluent result renders |
| `public/downloads/humidity-sensor-poster.pdf` | 0.5 MB | Undergraduate research poster, 3D Printing of Fully Integrated Humidity Sensor |
| `public/downloads/mmprt-fe-final-presentation.pdf` | 2.3 MB | Meniscal root study final presentation, 24 slides (printed from the Slides deck) |
| `public/downloads/mmprt-project-proposal.pdf` | 94 KB | Meniscal root study proposal (MEGR 4271) |
| `public/downloads/mmprt-fe-model-files.zip` | 26.6 MB | STEP geometry, Ansys input decks for all nine cases, materials, results CSV, every exported plot, Mechanical scripts |
| `public/downloads/mmprt-ansys-workbench-project.zip` | 14 MB | Ansys Workbench 2026 R1 Student project, solver result files removed |
| `public/downloads/jd6-robot-autonomous-run.ino` | 27 KB | Arduino sketch for the robot's autonomous run (header comment added; code as run on competition day) |
| `public/downloads/jd6-robot-manual-control.ino` | 12 KB | Arduino sketch for joystick control and position snapshots (header comment added) |
| `public/downloads/jd6-robot-final-design-review.pdf` | 11.5 MB | Junior Design robot final design review (FDR), 135 slides |
| `public/downloads/jd6-robot-arm-final-assembly-cad.zip` | 95 MB | SolidWorks final assembly of the robot as built, with the redesigned linear axis |

The robot CAD zip is close to GitHub's 100 MB per-file limit. If GitHub ever refuses it, attach it to a GitHub release instead and point the robot page's link at the release download.

GitHub's browser upload stops at 25 MB per file, so upload `lilly-inspect-full-assembly-cad.zip` with GitHub Desktop (it handles files up to 100 MB). If a download is missing, its button shows the 404 page.

## Likes

Every project card and project page has a heart button. The counts come from `api/likes.js`, which stores them in an Upstash Redis database. To turn the counts on (free tier is plenty):

1. In the Vercel dashboard, open this project, then **Storage**, then **Create Database** (or Marketplace), and pick **Upstash for Redis**. Accept the free plan and connect it to this project for Production and Preview.
2. Vercel adds the database's environment variables (`KV_REST_API_URL` and `KV_REST_API_TOKEN`, or `REDIS_URL`) to the project. `api/likes.js` reads any of these.
3. Optional: add an environment variable `LIKES_SALT` with any long random text. It changes how visitors are hashed.
4. Redeploy (push any commit, or Deployments, then Redeploy).

Until the database exists, `/api/likes` answers 503 and the hearts still work in each visitor's own browser, without counts. A visitor is a salted hash of their IP address and browser, so no IP is stored. Each visitor can like a project once and make at most 30 changes a minute.

To add a project to likes, add its page name (for example `robot`) to the `SLUGS` list in both `api/likes.js` and `public/assets/site.js`.

## Search

The round magnifier button in the top bar stretches into a search field (the `/` key opens it too). Results come from the `IDX` list in `public/assets/site.js`: one row per page or section with a title, link, short description and extra keywords. Add a row there when you add a project or section.

## Strava link

The Strava profile URL (`https://www.strava.com/athletes/1620803551`) appears in `public/index.html` (under Running, in the Contact links and in the footer) and in the contact footer of each page in `public/work/`. To change it, search the `public` folder for `strava.com/athletes` and replace every match.

## Résumé

The Contact section has a hidden "Résumé (PDF)" link. To turn it on:

1. Save the résumé as `public/resume.pdf`.
2. In `public/index.html`, find `id="resume-link"` and delete the word `hidden` on that line.

## Photos

To swap a photo, replace the file in `public/images/` (or `public/images/life/`) with one of the same name and shape. The portrait should stay 4:5 and the hiking photo 5:3.

## Editing

Edit the page you want (`public/index.html` or a file in `public/work/`), and `public/assets/site.css` for styles. Commit and push. Vercel redeploys automatically on every push to `main`, usually within a minute.

## Vercel settings

`vercel.json` sets everything, so the defaults on Vercel's import screen are fine:

- Framework Preset: Other
- Build Command: none
- Output Directory: `public` (set in `vercel.json`)
- Install Command: none (set in `vercel.json`)
