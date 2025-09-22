# Nexium Profile Embed Styling

 Overview

- The profile embed now follows a compact, Dank Memer-like layout: three-column top rows (Level | Coins | Items), second row (Commands | Pets | Showcase), followed by Level Stats, Collector Stats, and Adventure Stats.
- Uses a text progress bar for experience and compact inline fields for quick scanning.

 How to tweak

- Colors: adjust color mapping in `getUserColor` in `src/components/embeds/profile-embed.ts`.
- Progress bar length: change the default `length` argument passed to `renderProgressBar`.
- Additional fields: the embed reads optional properties on the user object (e.g., `wallet`, `bank`, `experienceToNext`, `nextLevelReward`, `achievements`, `adventures`). You can populate these in the repository layer or map database fields before calling `createUserProfileEmbed`.

 Notes

- The embed uses safe casts `(user as any)` for optional fields to avoid TypeScript mismatches with the core `User` type. For stronger typing, extend the `User` interface in `src/types/game-types.ts` with these optional properties.
- If you want a multi-page profile with component interactions (buttons/selects), reuse the existing interaction handlers and point them to the new embed builders.

 Examples

- To change the thumbnail source, set `avatarUrl` on the user object passed to the embed.

 Contact

- For UI tweaks, edit `src/components/embeds/profile-embed.ts` and run the unit tests in `server/` with `pnpm test`.
