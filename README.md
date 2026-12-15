# ARCH 606 Presentation Desk

Students open the class link, choose a parcel from 1 to 14, enter their name, and upload a deck or share its link. The desk uses a PDF for slide decks, one page per slide. Rehearsal shows the actual prepared file before submission. The browser remembers both fields. A submission replaces the previous upload for that parcel, even when the name changes. The class link grants submission access. **Preview class presentation** uses the current shared uploads.

On the crit laptop, open the public **Present** link. **Start presentation** and the class preview open on the Fifth City cover, with each available first slide cropped into its parcel on the West Village masterplan. Parcel 4 uses artwork from the Studio deck’s cover. Skipped parcels and parcels without a readable preview keep their map outlines and numbers. The queue also supports starting at any parcel or at the break. Use **Refresh** to fetch new uploads. **Manage uploads** unlocks deletion.

The default running order is 9, 8, 7, 6, 5, 4, Break, 3, 2, 1, 14, 13, 12, 11, 10. Choose **Edit order** in the running order to move parcels and Break with the arrows. Choose **Skip** for an absent parcel and **Include** to restore it. The browser saves these settings.

Use Right Arrow to move from each title card into its deck, then from the last slide to the next title card or Break. Left Arrow moves back through the same sequence for slide decks. **Full screen** hides the desk controls. Press Esc to restore them. Videos and audio advance when playback finishes, and Space plays or pauses them in full screen. The break lasts until you continue.

The break slide fits the West Village crop to the screen width. The axonometric stage, its crowd, the boats in side elevation and the passing traffic use an exaggerated illustration scale. A pterodactyl crosses the map with its shadow sweeping across the site ahead of it.

Parcel 4 is a live Poly Nation Studio slot. On the crit laptop, open your project in Studio and enable **Link ARCH 606 Crit Desk** beside the project tools. Select Parcel 4 in the host queue and choose **Test Studio connection** to check the link before the run. Allow localhost access if prompted. On Parcel 4’s title card, choose **Play Studio here** to stream the native deck in the browser. **Open in Studio window** launches the connected deck in Studio’s own window. If the browser blocks the connection during full screen, press Esc to access the retry controls. Finishing the linked deck continues to the next stop in the running order. The class preview identifies Parcel 4 as live.

| Format | Rehearsal and playback |
| --- | --- |
| PDF, images, video, audio | Browser viewer for device-supported codecs, with the original file available to download |
| PowerPoint (.pptx, .pptm, .ppsx, .ppsm) | Converts in the browser into the same pages shown in rehearsal and the run |
| Public Google Slides with PDF export enabled | Imports the source PDF export |
| Other slide links and older desktop formats | Attach a PDF export if the link or file can’t be imported |
| Standalone video, audio, and images | Plays in a single presentation slot |

The prepared file limit is 50 MB. Rehearse the prepared slides to check fonts and layout. Static slide exports omit slide animations and embedded playback. Submit standalone media links directly if playback is important.

## Hosting

GitHub Pages serves the static app from `main:/docs`. The separate Sites worker uses a private R2 binding for files and latest-by-parcel records. Its HTTP routes require distinct class and host capabilities. The class capability is required for uploads. The Present and class preview views are readable without a code and use time-limited file URLs. The host capability is required to manage uploads and delete them. Earlier submissions keyed by name remain accessible from the host queue.

- Run `npm run check` to check the JavaScript.
- Serve `docs/` with any static HTTP server for UI development.
- Set `API_ORIGIN` in `docs/config.js` to the storage worker's HTTPS origin.
- Set distinct randomly generated `CLASS_CODE` and `HOST_CODE` as backend secrets. For another Pages account, set `FRONTEND_ORIGIN` to the static app's origin.
- Run `node scripts/build-worker.mjs SITE_PROJECT_ID` to package the Worker and its R2 binding manifest in `dist/`.
- The Present link uses `?view=present`. The management link uses `?view=present#host=HOST_CODE`. The class link uses `#class=CLASS_CODE`. Keep the host link private.

The title cards and break use the supplied Fifth City Master Plan. PDF playback vendors Mozilla PDF.js 5.7.284 under the Apache 2.0 license. Local PowerPoint import uses pptx-browser 4.1.5 under the MIT license.
