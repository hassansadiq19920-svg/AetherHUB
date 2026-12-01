AetherHub website

1. Open index.html in a browser to test (all links work offline).
2. Before going live, find and replace "https://yourdomain.com" with your real domain in all .html files and in sitemap.xml and robots.txt.
3. Contact email in terms.html and privacy.html is hassanwebdev@gmail.com. Change it if needed.
4. Upload every file to your hosting root (Netlify, Vercel, Cloudflare Pages or any web host).
5. AdSense script is already in every page head. ads.txt must stay in the root folder. For manual ad units, paste the unit code inside the "Advertisement" boxes.
6. Submit sitemap.xml in Google Search Console.

--- NEW: Login, Google login, saved history, flow animation ---
New files: aether.css, aether.js, config.js (upload them with the rest, same folder).

A) Works right away (demo mode): email sign-up/sign-in stored on the visitor's own device, history saved on the device. The Google button shows a "not set up" note.

B) REAL login + Google + history synced across devices (free Firebase plan):
 1. console.firebase.google.com > Add project.
 2. Build > Authentication > Get started > enable "Email/Password" and "Google".
 3. Authentication > Settings > Authorized domains > add your real domain.
 4. Build > Firestore Database > Create database. In Rules paste:
      rules_version = '2';
      service cloud.firestore {
        match /databases/{db}/documents {
          match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
        }
      }
 5. Project settings > Your apps > Web (</>) > copy apiKey, authDomain, projectId, appId into config.js.
 6. Upload again. Done. (Firebase web keys are meant to be public; the rules above protect the data.)

Saved history: summaries, prompts, JSON, word counts, EMI / income / percent calculations, focus sessions, water and completed habits. Passwords are never stored. Guests keep history on the device; it merges into the account on sign-in.
