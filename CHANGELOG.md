# Changelog

## 0.1.0 - not released yet

First version of the gallery.

- Windows: favorites, tags and notes stay visible after a restart (they were stored under lower-case paths
  and the window looked them up by the real path). G-code and model files are kept byte for byte by git.

- A folder (with subfolders) as a grid of tiles or a strip; 3D toolpath previews from one angle, the picture
  from the file while the 3D is built; a live 3D view under the mouse.
- Print time, filament (grams, meters, cost by the spool price), filament type and temperatures, nozzle, layer
  height, printer, size, layers, fits on the bed, slicer, date, file size - from OrcaSlicer, Elegoo Slicer,
  Slicer CC, PrusaSlicer, Bambu Studio and Cura files.
- Formats: `.gcode`, `.gcode.3mf`, `.bgcode` (heatshrink, MeatPack, CRC32), `.3mf` and `.stl` models.
- Search, sort and filters; favorites, tags, notes, "printed / not printed" stored apart from the files.
- Open large: layer slider, colors by line type or filament color, legend, all file settings.
- Upload to an Elegoo printer; printing only after "Print" in the system confirmation window.
- Watching the folder, a cache by path + size + date, parsing in worker threads, visible tiles first.
- Five themes, Russian and English, narrow window, the window remembers its size and place.
- Shared code with Slicer CC in `src/shared` (see `SOURCE.md`).
- Fixed after an independent review: marks lost on Windows, purge line counted in the size, a print without the
  button, two folders opened at once, marks saved to the wrong file, WebGL leaks of an embedded gallery, ZIP
  bombs, any folder opened from the window, cancel broken by a second send, date filter one day off, G-code over
  512 MB, unreadable file names.
- Tests: laws on random inputs with a seed, branch coverage with limits, mutation check, Playwright tests of the
  invisible window, CI.
