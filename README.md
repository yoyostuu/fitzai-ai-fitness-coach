# FITZAI

**Your camera is the coach.** FITZAI watches your form, counts your reps and tells you what to fix, all inside the browser. No account, no server, and your video never leaves your device.

## What it does

**Coaching**
* Tracks 33 body landmarks with MediaPipe Pose
* Counts squats, push ups, lunges, lateral raises and bicep curls
* Gives form feedback and live joint angles
* Speaks the count, the count with corrections, or nothing at all

**Training**
* Today’s plan on the home page with a single tap start
* Weekly streaks that leave room for rest days
* Sets, rest timer with a 10 second warning and an optional tempo guide
* Hold one hand above your head to finish a set or end a rest
* Beginner and Regular modes, with a drawn guide for each exercise

**Extras**
* Session history and analytics
* Challenge a friend with a link that carries the target
* Installable, with offline support after the first load

## Built with

JavaScript, Vite, Tailwind CSS, MediaPipe Tasks Vision, Three.js, GSAP and Chart.js

## Run it locally

You need Node.js 20 and a webcam.

```bash
cd project
npm install
npm run dev
```

Open the address Vite prints. Camera access needs `localhost` or HTTPS.

```bash
npm test          # analysis and data tests
npm run build     # production build in project/dist
```

## Deploy

Push this folder as the repository root, then choose **Settings, Pages, Source: GitHub Actions**. Each push to `main` tests, builds and publishes the site.

## Privacy

Pose detection runs on your device. Workout history is stored in your browser.

## Note

FITZAI offers rule based guidance. It is not medical advice.
