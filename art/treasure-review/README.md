Cabin valuables and furniture review
====================================

Run `node art/treasure-review/check.mjs` against the feature preview on port
5177, or set `FOX_REVIEW_URL` to another checkout's server. Screenshots are
local artifacts, ignored by Git.

The browser check uses real keyboard and touch inputs to jump onto the table,
then checks chest unlocking, visible valuables, a separate grab action,
preserved loot after a catch and return, and reset through the new-layout UI.
The desktop scenario also jumps into the chest to collect its contents and
jumps out again. Only the final fish/acorn sweep extends the review-only grace
period, to isolate completion/restart from the chase already tested normally.

Unit tests exercise every furniture surface at 20, 60, and 120 FPS, platform
landing/staying/re-jumping, side blocking, dropping off edges, climbing from
the chair to the bookshelf, hollow chest collision, and one-time loot pickup.
