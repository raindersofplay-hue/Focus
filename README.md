# FOCUS

A tiny, static YouTube video viewer. No framework or build step. Sending videos between devices uses a free Firebase Realtime Database: put its URL in `DB_URL` at the top of `app.js`.

## Run it

Open `index.html` in a browser, or use any static local server.

## Deploy with GitHub + Vercel

1. Create a new GitHub repository named `focus`.
2. Upload the three website files: `index.html`, `style.css`, and `app.js` (you can also upload this README).
3. In Vercel, choose **Add New → Project**, import the `focus` repository, and deploy.
4. No build command or environment variables are needed. Vercel can deploy it as a static site.

## Notes about YouTube recommendations

The page itself has no feed, search, sidebar, suggested videos, or recommendations. It embeds only the video URL the visitor enters, using YouTube's privacy-enhanced embed domain. The player uses `rel=0`; YouTube documents that this limits related videos at the end to videos from the same channel, but does **not** completely remove them. YouTube controls and branding remain part of the official player.
