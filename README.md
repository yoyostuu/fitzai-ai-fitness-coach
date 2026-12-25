# FITZAI

**AI fitness coaching that needs only a webcam.**

FITZAI counts reps, checks form and builds training consistency in real time. It runs entirely in the browser, so there is no hardware to buy, no account to create and no video leaving the device.

## The problem

Most people who train alone have no one checking their form. Personal trainers cost money, wearables mostly track activity rather than technique, and many camera apps ask you to trust them with your video.

## The solution

| User need | What FITZAI delivers |
|---|---|
| “Am I doing this right?” | Live form feedback and joint angles |
| “I lose count.” | Automatic rep counting with optional voice |
| “I can’t stay consistent.” | Daily plan, weekly streaks and room for rest days |
| “I don’t want to touch my screen.” | Raise one hand to finish a set or end a rest |
| “I care about privacy.” | All pose detection happens on the device |

Supported movements: squats, push ups, lunges, lateral raises and bicep curls.

## Why it matters as a product

* **Low friction:** open a link and start training, with no sign up
* **Low running cost:** static hosting, with no inference servers to pay for
* **Privacy by design:** video is processed locally and never uploaded
* **Built in sharing:** challenge links carry a rep target to a friend
* **Works like an app:** installable, with offline support after the first load

## Engineering highlights

* Real time computer vision in the browser using MediaPipe Pose with 33 body landmarks
* Rule based analysis engine for exercise recognition, rep counting and form scoring
* Modular JavaScript separating camera, pose, analysis, data and interface layers
* 75 automated tests covering movement analysis and workout data
* Continuous deployment through GitHub Actions, which tests and builds before publishing

## Tech stack

JavaScript, Vite, Tailwind CSS, MediaPipe Tasks Vision, Three.js, GSAP and Chart.js

## Quick start

Requires Node.js 20 and a webcam.

```bash
cd project
npm install
npm run dev
```

Other commands: `npm test` and `npm run build`. Camera access needs `localhost` or HTTPS.

## Deploy

Push this folder as the repository root, then choose **Settings, Pages, Source: GitHub Actions**.

## Disclaimer

FITZAI provides rule based training guidance. It is not medical advice.
