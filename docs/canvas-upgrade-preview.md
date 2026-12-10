# Canvas edition

The standalone [Canvas workspace](../canvas-edition/listing_studio.html) adds a reusable broker profile, multiple property workspaces, automatic local saving, backups, a readiness score and pre-sharing review. The React and TypeScript application uses the existing Vite and Express entry points.

Serve the repository locally and open `/canvas-edition/listing_studio.html`. The Canvas edition stores listing facts and media in the browser?s IndexedDB and stores workspace and branding preferences locally. Back up individual listings as ZIP files before transferring them between devices or browser profiles. A listing backup includes property details and attached media. Handle it as you would the original listing files.

A listing?s completion percentage tracks workflow progress. The readiness score reflects quality and consistency checks. Confirm owner approval, fact accuracy and phone playback before sharing. Changing inputs can invalidate prior approvals and related media. Use a draft export for internal review.

The Canvas template workflow needs no API key. Live Gemini features use an experimental integration whose inference availability depends on the provider. See the [screenshot gallery](canvas-edition-showcase.md) and [release checklist](release-checklist.md).
