# ARCH 606 Presentation Desk

Students open the class link, choose a parcel from 1 to 14, enter their name, and upload one file or share a presentation link. The browser remembers both fields. A submission replaces the previous upload for that parcel, even when the name changes. The class link grants submission access. **Preview class presentation** uses the current shared uploads.

On the crit laptop, open the public **Present** link. **Start presentation** starts at parcel 9. The queue also supports starting at any parcel or at the break. Use **Refresh** to fetch new uploads. **Manage uploads** unlocks the host tools to copy the class link or delete a submission.

The running order is 9, 8, 7, 6, 5, 4, 3, 2, break, 1, 14, 13, 12, 11, 10. Each parcel starts with a masterplan-style title card. The Next button or Right Arrow advances through PDF pages and the shared run. Videos and audio advance when playback finishes. Use **Next parcel** after finishing a third-party or desktop presentation. The break lasts until you continue.

Parcel 4 is a live Poly Nation Studio slot. Open your project in the Windows app and enable **Link ARCH 606 Crit Desk**. Choose **Open in Studio** on Parcel 4’s title card. If the browser asks for local-network access, allow it on the crit laptop. The desk opens the native Godot deck and advances to Parcel 3 when you finish in Studio. For a manual handoff, switch to Studio yourself, then return to the same tab and choose **Next parcel**. The class preview identifies Parcel 4 as live.

| Format | Rehearsal and playback |
| --- | --- |
| PDF, images, video, audio | Browser viewer for device-supported codecs, with the original file available to download |
| Canva, Google Slides, Google Drive, YouTube, Vimeo | Preview when sharing settings and the provider allow it, with an option to open the provider directly |
| PowerPoint, Keynote, OpenDocument | Download the original and open it in the corresponding installed app to preserve animations, links, and embedded media |
| Other presentation tools, including PowerPoint Online | Open the shared URL in its own viewer |

The file limit is 50 MB. For larger files, share a link which the crit laptop can access. Test run uses the selected local file or link and can be used before submitting.

## Hosting

GitHub Pages serves the static app from `main:/docs`. The separate Sites worker uses a private R2 binding for files and latest-by-parcel records. Its HTTP routes require distinct class and host capabilities. The class capability is required for uploads. The Present and class preview views are readable without a code and use time-limited file URLs. The host capability is required to manage uploads and delete them. Earlier submissions keyed by name remain accessible from the host queue.

- Run `npm run check` to check the JavaScript.
- Serve `docs/` with any static HTTP server for UI development.
- Set `API_ORIGIN` in `docs/config.js` to the storage worker's HTTPS origin.
- Set distinct randomly generated `CLASS_CODE` and `HOST_CODE` as backend secrets. For another Pages account, set `FRONTEND_ORIGIN` to the static app's origin.
- Run `node scripts/build-worker.mjs SITE_PROJECT_ID` to package the Worker and its R2 binding manifest in `dist/`.
- The Present link uses `?view=present`. The management link uses `?view=present#host=HOST_CODE`. The class link uses `#class=CLASS_CODE`. Keep the host link private.

The title cards and break use the supplied Fifth City Master Plan. PDF playback vendors Mozilla PDF.js 5.7.284 under the Apache 2.0 license.
