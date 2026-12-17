# Poker Analyzer

A dark-mode desktop poker hand history analyzer and replayer built with Electron, React, and TypeScript. Designed for post-session review with interactive EV graphing, positional breakdowns, a 13×13 starting hand heatmap, and a visual table replayer.

## Features

- **Results Dashboard**
  - **4-Line Cumulative Graph**: Interactive SVG chart tracking `Win/Loss (bb)`, `All-in EV (bb)`, `Won with SD (bb)`, and `Won without SD (bb)` with toggleable series and hover tooltips.
  - **Breakdown Table**: Filterable stats grouped by `Position`, `Pot Type`, `Buy-In`, and `Month` (`Hands`, `BB Won`, `All-in EV`, `BB/100`, `EV BB/100`).
  - **13×13 Win/Loss Heatmap**: Color-coded matrix from `AA` to `22` with click-to-filter support.
  - **Filters & Date Range Picker**: Filter by game format (`Tournament` / `Cash`), street actions (`Saw Flop`, `All-In`, `Showdown`, `3-Bet+`), search query, and a dual-month date range picker with quick presets.
- **Hands Explorer**
  - Full-width hand table showing street-by-street action sequences (`Preflop`, `Flop`, `Turn`, `River`), 4-color deck cards, pot size, and net win/loss.
  - Multi-select checkboxes with a floating action bar for bulk note tagging and permanent deletion with confirmation.
- **Uploads & Local Persistence**
  - Slide-over upload drawer supporting drag-and-drop, file/folder selection (`.txt`, `.zip`, or directories), and clipboard paste (`Ctrl+V`).
  - Daily summary table grouped by `Day Played` with Showdown / All-In / Fold distribution bars.
  - Automatic deduplication by hand ID and persistent local storage across app restarts.
- **Hand Replayer**
  - Step-by-step visual table playback with Hero centered at the bottom, circular seat stacks in BB, per-street bet chip stacks, and raw hand history viewer.

## Tech Stack

- **Desktop**: Electron
- **Frontend**: React 18, TypeScript, Vite, Lucide Icons, JSZip, Inter (`@fontsource/inter`)
- **Equity Engine**: 7-card Texas Hold'em evaluator with exact Turn/Flop enumeration and Monte Carlo Preflop EV calculation

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation & Development

```bash
npm install
npm run dev
```

### Build & Package (Windows Portable `.exe`)

```bash
npm run electron:build
```

The packaged executable will be output to `release/Poker Analyzer.exe`.
