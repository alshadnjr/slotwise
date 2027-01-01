# Slotwise film, part 1: motion graphics

Files are in `out/`, one still per second in `contact/`. Clips are 1920x1080, 30 fps, H.264, no audio.

| File | Length | Cut points, in frames |
|---|---|---|
| M1_cold_open.mp4 | 9 s, 270 | headline 77, slab 178, grid snaps 255 |
| M2_title.mp4 | 7 s, 210 | starts on M1's last grid, wordmark 51, tagline 72, solid base from 205 |
| M3_problem.mp4 | 10 s, 300 | cards 4, 38, 73, 107; people 167; tiles turn over 261 |
| M4_race_proof.mp4 | 10 s, 300 | slot is won 52, "1 booked" 84, "49 refused" 128 to 178 |
| M5_architecture.mp4 | 14 s, 420 | race 108, lock 143, sweep 212, numbers 310 |
| M6_recap_end.mp4 | 14 s, 420 | web address 188, wordmark 270, still from 375 |
| T_tile_wipe.mov / .mp4 | 0.7 s, 21 | frame covered at 10: cut there. The .mov has alpha |
| O_tap_ripple.mov | 14 frames | 256x256, alpha, centre of the tap is the centre of the file |
| O_callout_*.mov (6) | 2 s, 60 | 1120x200, alpha, line starts at x 32 y 100. Hold the last frame |
| O_phone_frame.png | | 848x1756, clear screen 780x1688 at 34, 34 |
| O_browser_frame.png | | 1628x988, clear screen 1600x900 at 14, 74 |

## Where each number comes from
- **1 booked, 49 refused:** `npm run race` against the live server on 2027-01-01. `../data/race.json`.
  The slot in that run was Badminton Court 1 at 6:00 AM on 3 January. The "court-1 / 6:00 PM" label is an
  illustration, not the slot that was raced.
- **90 backend tests passed:** `npm test` in `backend/` at commit 630c8ce. `../data/tests.json`.
- **Accessibility 100, performance 95:** Lighthouse, mobile emulation, live `/app` page, one run.
  `../data/lighthouse.json`. An earlier run gave 68 while the tests were using the same computer, so it
  was thrown away.

## Differences from the brief
- HyperFrames was not tried. With 20 minutes left, the fallback was used from the start: HTML and GSAP,
  drawn frame by frame with Playwright and joined with FFmpeg.
- The branch starts from `main`, because the new design is there and the old `frontend` branch holds
  the history that was replaced.
- Words in M6's long line are 58 px. The smallest text in the film is 34 px.

## Not verified
- Playback next to the real footage and in Part 2's editor.
- "409 duplicate key" is the wording from the brief. The API returns status 409 with the code SLOT_TAKEN,
  after the database refuses the duplicate key.

## Render again
Needs `npm ci` in `frontend/` and FFmpeg: `node render.mjs`, or `node render.mjs M5` for one clip.
