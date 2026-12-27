# Adding a new book to Sara Learning App

Number of books is dynamic. New books appear automatically next time the app
opens (fresh catalog), with a NEW badge. No reinstall, no code change.

## Easiest way (admin, inside the app)
1. Log in as the admin user (first registered user).
2. Parents ⚙️ → **Add book যোগ**.
3. Write book name (English + Bengali), pick a colour, choose the page
   pictures in order (name them 001, 002, 003… so order is correct).
4. Tap **Add book**. Pages are resized, thumbnails made, and the book appears
   on the bookshelf for every user immediately.
Limits: up to 200 pages, 10 MB per picture, WebP/PNG/JPG.

## Server way (File Manager / FTP)
1. Create folder `assets/pages/<book-id>/` — book-id small letters/numbers/dash,
   e.g. `assets/pages/nature-weather/`.
2. Put page images inside named `001.webp`, `002.webp`, … in reading order
   (PNG/JPG also work: `001.png`). Best size about 1150px wide.
3. Optional thumbnails: same names in `assets/thumbs/<book-id>/` (about 240px
   wide). If missing, the app uses the full page as thumbnail automatically.
4. Optional `assets/pages/<book-id>/book.json`:
   `{"title":"Nature and Weather","bn":"প্রকৃতি ও আবহাওয়া","color":"#26a69a","sort":110}`
   Without it, the title comes from the folder name.
5. Open the app — the new book is on the bookshelf. Page count is counted
   from the actual files, so adding/removing page files updates it too.

## Removing / hiding a book
- Admin: open any page of the book → Parents ⚙️ → **Hide this book**.
  It disappears for everyone; writing/stars and files are kept.
- Or delete/rename the folder on the server — it disappears next open.
