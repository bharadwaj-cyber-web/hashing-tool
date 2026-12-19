# Digest – web hashing tool

Hashes text and files in the browser (MD5, SHA-1, SHA-256, SHA-384, SHA-512), with optional HMAC,
a "check against a known hash" box, a colour fingerprint for comparing hashes at a glance, and a
wordlist lookup for reversing a hash of a known value (e.g. a common password).
No build step, no dependencies, nothing is uploaded.

Use the wordlist lookup only on hashes you own or are authorized to test, such as checking a
password of your own against a common-password list.

## Run it
Pick one:
- **VS Code:** install the *Live Server* extension, right-click `index.html` → *Open with Live Server*.
- **Python:** `python server.py` (opens http://localhost:8000).
- **Node:** `npx serve .`
- **Just open `index.html`.** Works in most browsers, but SHA hashing needs a "secure context";
  if you see an error about Web Crypto, use one of the options above.

## Files
- `hashing.js` – hashing core (MD5 implemented here, SHA/HMAC via Web Crypto). Reusable anywhere.
- `app.js` – UI logic. `index.html` / `style.css` – page and styling.
- `test.js` – `node test.js` checks the core against Node's crypto.

## Ideas for next steps
- Add a backend (Node/Express or Flask) for hashing very large files by streaming.
- Add SHA-3 or BLAKE2 via a library, or bcrypt/Argon2 for passwords (server-side).
- Package it as a PWA so it works offline.

Note: files are read fully into memory, so very large files (about 1 GB+) may fail in the browser.
