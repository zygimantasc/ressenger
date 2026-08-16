# Ressenger

A minimal macOS desktop app for [Messenger](https://www.messenger.com/).

Meta ships Messenger as a web app and nothing else. This is a native window
around it, with a Dock badge so you can see unread messages without keeping a
browser tab open.

## What it does

- Opens messenger.com in its own app window, with your login remembered
- Shows the unread count as a **Dock badge**
- **Closing the window hides it** — the app keeps running and the badge keeps
  updating. Cmd+Q quits for real.
- Remembers window size and position between launches
- Opens links from chats in your default browser
- Allows camera and microphone so voice and video calls work

## What it deliberately does not do

- **No notification banners.** The Dock badge is the only alert. Messenger's own
  web notifications are denied at the permission layer.
- No themes, dark-mode injection, custom CSS or multi-account support. For any
  of that, use [Caprine](https://github.com/sindresorhus/caprine).

## Running it

```sh
npm install
npm start
```

## Tests

```sh
npm test
```

The tests cover the two pieces of real logic: parsing the unread count out of
Messenger's page title, and reconciling saved window bounds against the
displays currently attached. The Electron shell itself is verified by running
it — there is no automated coverage of the Messenger session.

## The icon

`build/icon.svg` is the source. To regenerate the PNG and `.icns` after editing
it:

```sh
npm run icon
```

Rendering goes through Electron's Chromium rather than `qlmanage -t`, because
QuickLook composites thumbnails onto opaque white — which bakes a white plate
into the transparent margin. It looks fine in an image viewer and obviously
broken in the Dock. The script asserts the corner pixel is transparent so that
cannot happen again silently.

The mark is a Messenger-style speech bubble drawn for this app. Messenger and
its logo are trademarks of Meta; this is a personal-use client, not an official
or affiliated one.

## Building a .app

```sh
npm run dist
```

Produces an arm64 `.dmg` in `dist/`.

The build is **unsigned**, since signing requires a paid Apple Developer
account. macOS will refuse to open it on the first try. Right-click the app and
choose **Open**, then confirm — once. After that it launches normally.

## How the badge works

Messenger writes the unread count into the page title (`(3) Messenger`). The app
reads it via Electron's `page-title-updated` event and sets the Dock badge from
it.

This is on purpose. The obvious alternative is to inject a script and watch the
conversation list in the DOM, which is how most Messenger wrappers do it — and
it is why they break every time Meta reshuffles their class names. The page
title is a stable, public surface. There is no preload script here and nothing
is injected into the page.

If Messenger ever changes its title format, the badge clears rather than
freezing on a stale number, and the fix is one regex in `src/badge.js`.

## License

MIT
