# ARCH 606 Presentation Desk

Students open the class link, enter their full name, and upload one file or share a presentation link. Their browser remembers the name. Submitting under the same name replaces the previous version across devices. The class link grants write access, so share it with the class.

On the crit laptop, open the private host link and choose a name from the queue. Use **Copy class link** to get the student link, **Refresh** to fetch the latest submissions, and **Delete presentation** to remove the selected submission.

| Format | Rehearsal and playback |
| --- | --- |
| PDF, images, video, audio | Browser viewer for device-supported codecs, with the original file available to download |
| Canva, Google Slides, Google Drive, YouTube, Vimeo | Preview when sharing settings and the provider allow it, with an option to open the provider directly |
| PowerPoint, Keynote, OpenDocument | Download the original and open it in the corresponding installed app to preserve animations, links, and embedded media |
| Other presentation tools, including PowerPoint Online | Open the shared URL in its own viewer |

The file limit is 50 MB. For larger files, share a link which the crit laptop can access. Test run uses the selected local file or link and can be used before submitting.

## Hosting

GitHub Pages serves the static app from `main:/docs`. The separate Sites worker uses a private R2 binding for files and latest-by-name records. Its HTTP routes require distinct class and host capabilities. The host capability is required to list, view, or remove submissions. Downloads and in-browser playback use time-limited URLs minted only for the host.

- Run `npm run check` to check the JavaScript.
- Serve `docs/` with any static HTTP server for UI development.
- Set `API_ORIGIN` in `docs/config.js` to the storage worker's HTTPS origin.
- Set distinct randomly generated `CLASS_CODE` and `HOST_CODE` as backend secrets. For another Pages account, set `FRONTEND_ORIGIN` to the static app's origin.
- Run `node scripts/build-worker.mjs SITE_PROJECT_ID` to package the Worker and its R2 binding manifest in `dist/`.
- The host link uses `?view=queue#host=HOST_CODE`. The class link uses `#class=CLASS_CODE`. Keep the host link private.

The banner uses a crop from the supplied Fifth City Master Plan.
