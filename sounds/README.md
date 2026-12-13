# Move sounds

Place four mono WAV clips in this directory.

| File | Movement |
| --- | --- |
| `w.wav` | Up |
| `a.wav` | Left |
| `s.wav` | Down |
| `d.wav` | Right |

Trim each clip to about 20–25 ms for 4× playback. Put the click near the beginning, use a short fade at the end, and keep the volume similar across files. Starting the game enables sound automatically. The matching clip plays when a successful move changes direction. Missing clips are silent. Rebuild the web bundle and sync Android after adding or replacing files.

Food pickups and board clears use built-in audio cues. The final food plays the victory cue.
