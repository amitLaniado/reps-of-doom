# Reps of Doom

Every workout you log in Hevy becomes a heavy metal song, with lyrics and an album cover. Built for Hevy Labs with a lot of AI help. Not affiliated with Hevy.

![Reps of Doom playing a leg day](docs/song.png)

| In the workout | In the song |
|---|---|
| Every rep | One hit on the guitar and the kick drum. Fast songs play each set twice. |
| Heaviest set | Guitar tuning, from E standard down to Drop A at 180 kg |
| Usual number of reps | Genre and speed: doom, groove, thrash or speed metal |
| Each exercise | Its own riff, the same every week |
| Warm-up sets | The quiet intro |
| Set to failure | A scream |
| Drop set | Half speed |
| Weight record | A guitar solo |

The barbell on the cover is loaded to your real top weight, counting a 20 kg bar and up to nine plates a side.

## Try it

Open [the site](https://reps-of-doom.hello-techaround-il.workers.dev) and press **Unleash**. The sample songs need no account. Press **Connect Hevy** to hear your own latest 50 workouts.

A record means more weight than in any earlier workout among those 50. Older workouts are not loaded.

## How it works

- `public/song.js` turns a workout into a score. The same workout always gives the same song.
- `public/synth.js` plays the score: plucked strings through a simulated amplifier, drums and a growl. No samples and no AI service.
- `public/cover.js` draws the cover.
- `api/` holds four small functions: sign in with Hevy, the return from Hevy, load workouts, disconnect.

The song is made in your browser. The server stores nothing. It asks Hevy only for permission to read workouts, and keeps the key in a cookie that page scripts cannot read. See [the privacy page](public/privacy.html).

## Run it

Needs Node 22 or later. There is nothing to install.

```
npm start   # http://localhost:3000, sample songs only
npm test
```

To connect real accounts, create an app at developers.hevy.com with the scope `read-workout` and the redirect address `https://<your site>/api/callback`. Then set these on the server:

- `HEVY_CLIENT_ID`
- `HEVY_CLIENT_SECRET`
- `HEVY_REDIRECT_URI`, only if the redirect address differs from the site's own address

The code runs on Vercel (`vercel.json`) or Cloudflare Workers (`wrangler.jsonc`).

## Licences

The code is under the MIT licence. The fonts Metal Mania and Barlow Condensed are under the SIL Open Font License, included in `public/fonts`.
