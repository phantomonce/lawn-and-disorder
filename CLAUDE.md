# Lawn & Disorder: rules for AI assistants

- **Security:** run the `app-security-guard` skill when building anything here and again before every publish. Results so far: `docs/SECURITY.md`.
- Treat everything from another phone as untrusted. New message fields need a limit in `src/match.js`.
- Show players' text with `textContent`, never `innerHTML`.
- A new outside address needs adding to the Content-Security-Policy in `index.html`.
- **Publishing:** pushing to `main` puts the game live. The owner is batching changes: do not push until asked.
- Every release: raise the version in `src/version.js` and `sw.js`, and add patch notes.
- The repository is public: no names, personal details or secrets, except the business contact details on `legal.html` that the owner approved.
