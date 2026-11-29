# Security

Code to Video runs entirely on your own machine. The parts that matter most
for security are the local dashboard (`npm start`), which must only accept
connections from this computer, and `npm run capture`, which opens the
websites you configure in a headless browser.

## Reporting a problem

Please don't open a public issue for a security problem. Use GitHub's
**Report a vulnerability** button on the repository's Security tab (private
vulnerability reporting). Include what you found, how to reproduce it, and
what it lets someone do. You'll get an answer as soon as a maintainer can
look at it, and credit in the fix if you want it.

## Supported versions

Only the latest commit on `main` gets fixes.
