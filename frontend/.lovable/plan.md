

## Update Browser Tab Favicon

Copy the uploaded music logo to the public directory and update `index.html` to use it as the favicon.

### Steps

1. **Copy the uploaded image** from `user-uploads://music_logo.webp` to `public/favicon.webp`
2. **Update `index.html`** to reference the new favicon:
   - Replace the existing `<link rel="icon" href="/favicon.ico">` with `<link rel="icon" href="/favicon.webp" type="image/webp">`

### Technical Details
- File: `index.html` -- add/update the favicon link tag in the `<head>` section
- The existing `public/favicon.ico` can remain but will no longer be referenced

