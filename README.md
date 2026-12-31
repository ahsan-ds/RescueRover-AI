[![RescueRover AI. Warehouse route from the base to a survivor in 22 steps. Open the simulator.](overview.svg)](https://ahsan-ds.github.io/RescueRover-AI/)

# RescueRover AI

**[Launch the live simulator ↗](https://ahsan-ds.github.io/RescueRover-AI/)** &nbsp; · &nbsp; [Download ZIP](https://github.com/ahsan-ds/RescueRover-AI/archive/refs/heads/main.zip) &nbsp; · &nbsp; [How it works](#how-it-works) &nbsp; · &nbsp; [Test results](#test-results)

A simulated rescue rover must reach a marked survivor and bring them back to base. Place rubble across its route while it moves. Can it still get home? Compare two classical AI search algorithms on the same map and see how much of the grid each explores.

**Robotics semester project** &nbsp; / &nbsp; 4 scenarios &nbsp; / &nbsp; 17 × 11 grid &nbsp; / &nbsp; Runs offline

## Try a one-minute mission

1. Open the [demo](https://ahsan-ds.github.io/RescueRover-AI/). On **Warehouse**, enable **Show search**. Select BFS, then A\*. Look for the difference in shaded cells.
2. Choose **Rapid · 4×** and click **Start rescue**. The orange rover travels 22 steps to the red marker. The objective switches to **Return to base**. After 44 moves the counter reads **1/1**.
3. Select **Open ground**. Click the cell immediately to the right of the rover. The route grows from 14 to 16 steps. Select **Undo** to restore the straight route.
4. Start again and add an obstacle ahead of the rover. The green line changes from its current position. Block every exit to trigger **No route**, then open a passage and continue.

> **Offline demo** — Download and extract the ZIP, then open `index.html` in a modern browser with JavaScript enabled. The simulator needs no server, build step, account or internet connection.

## Controls

| Control | What to watch |
|---|---|
| Scenario | Load Warehouse, Collapsed block, Field hospital or Open ground. Switching layouts replaces your edits. |
| Obstacles / Undo | Click or drag to add or erase walls. Undo reverses the last wall cell edit. |
| Base / Survivor | Select a tool and an empty cell before the first move. |
| A\* / BFS | Choose which computed route the rover follows. Both results remain visible. |
| Show search | Shade the cells checked by the selected planner. Green dashes show the plan and blue shows past movement. |
| Start / Pause / Resume | Run at 0.5×, 1×, 2× or 4×. **Step** advances one cell while idle or paused. |
| Reset / Run again | Restart on the edited map. To restore a preset, switch away and back. |
| Keyboard | Tab into the map, move focus with arrow keys and use Enter or Space to apply the selected tool. |

## How it works

The browser knows the map, rover position and survivor location. Each free cell is a graph node. Adjacent cells share an edge of cost one. The rover can travel up, down, left or right.

```mermaid
flowchart TD
    A[Load map or edit obstacles] --> B["Compute BFS and A* from current position"]
    B --> C{Route available?}
    C -->|No| D[Stop and wait for an edit]
    D --> A
    C -->|Yes| E[Validate and move one cell]
    E --> F{Reached target?}
    F -->|No| E
    F -->|Survivor| G[Pick up survivor and target base]
    G --> B
    F -->|Base with survivor| H[Complete mission]
```

### Two ways to plan

| | Breadth-first search (BFS) | A\* search |
|---|---|---|
| Next cell | First in, first out | Lowest `f = g + h`, then lower `h` |
| Information used | Distance in steps from the start | Cost so far plus an estimate to the goal |
| Role | Reference shortest path on this unit-cost grid | Direct the search toward the goal |
| Implementation | Array queue | Sorted array, re-ordered before each selection |

For A\*, **g** is the number of moves so far. **h** is the Manhattan distance, `abs(x - goalX) + abs(y - goalY)`. A cell three columns and two rows from the target needs at least five moves. Walls can increase that number. Each legal move changes the estimate by at most one, so the heuristic is consistent.

Both planners return a shortest path for a fixed layout under these rules. They may choose different equally short routes. When the map changes, each new plan is optimal for the current snapshot. The full journey can include a detour.

### Code map

The simulation lives in [index.html](index.html). HTML defines the controls, CSS adapts the layout, JavaScript handles decisions and SVG draws the grid.

| Responsibility | Functions and data |
|---|---|
| Map | `plans` stores four layouts. `layout()` reads markers and creates a wall set. Each cell ID is `row * 17 + column` using zero-based indices. |
| Planner | `neighbours()` respects edges. `distance()` calculates the heuristic. `search()` records the best known cost and parent of each cell, then reverses the parent chain to recover a route. |
| Comparison | `compare()` runs both searches on the same snapshot. `plan()` selects a route and stops movement if none exists. |
| Mission | `mission()` creates state. `target()` selects survivor or base. `advance()` checks the next cell and updates position, trail, pickup and completion. |
| Interaction | `edit()` replans after an edit. `tick()` advances the mission. `render()`, `paint()` and `clock()` update the interface. |

## Test results

Measured with [tests.js](tests.js) on Node.js v24.24.0. Each row starts from an unedited preset. Checked counts refer to the **outbound** search, including start and goal when removed from the queue. Both algorithms completed all four round trips.

| Scenario | BFS steps out | A\* steps out | BFS checked | A\* checked | Round trip |
|---|---:|---:|---:|---:|---:|
| Warehouse | 22 | 22 | 117 | **23** | 44 |
| Collapsed block | 38 | 38 | 95 | **83** | 76 |
| Field hospital | 22 | 22 | 113 | **30** | 44 |
| Open ground | 14 | 14 | 136 | **15** | 28 |

**Warehouse finding** — A\* checked 94 fewer cells, about 80.3% fewer than BFS. The shortest distance remained 22 moves. On Collapsed block, the difference fell to 12 cells. Search effort depends on map geometry and tie breaking.

**Reading the dashboard** — Steps and Checked describe the last plan for the current leg. Moves accumulates actual travel. Elapsed tracks active playback, excluding pauses and manual steps. The comparison measures cell expansions. Runtime can also depend on array sorting, so these counts alone cannot establish a speedup.

### Reproduce the checks

From the extracted folder, run the core checks with Node.js.

```sh
node tests.js
```

For optional simulated UI checks, install jsdom in the extracted folder and run the extended suite.

```sh
npm install --no-save jsdom@26
node tests.js --ui
```

| Check | Observed outcome | Status |
|---|---|---|
| Four presets × two planners | Eight round trips completed with legal moves and correct pickup and return | Pass |
| Obstacle on the next step | Stale move refused. New Open ground plan took 16 steps instead of 14 | Pass |
| Surrounded base | Both planners returned empty routes. Rover stayed in place | Pass |
| Grid boundary | Moving right from the last column cannot wrap to the next row | Pass |
| 100 generated grids | Seed 42, 28% wall probability for each cell except the start and goal. Planners agreed on path length or no route. Returned paths avoided walls and used adjacent cells | Pass |
| UI checks with jsdom | 187 cells, step, playback, pause, reset, mission completion, editing, blocked state, undo, moving base and replanning | Pass |

The generated-grid test cross-checks two planners that share code. It supplements the known-distance and boundary checks. It cannot establish correctness for every possible map.

## Limitations and next experiments

- **Known map and single target.** A sensor simulator could reveal unknown cells as the rover moves. Multiple survivors would require choosing a rescue order.
- **Equal movement costs.** Give rubble a cost and compare A\* against Dijkstra’s algorithm for minimum-cost routes.
- **Small grid.** Replace repeated sorting with a priority queue, then benchmark planning time and expanded cells separately on larger grids.
- **Ideal motion.** A physical rover would need localization, clearance checks, sensors, motor control and independent safety testing. This classroom simulation assumes exact movement.

## Source and license

The BFS, A\* and path reconstruction logic was adapted from [yingchaotw/micromouse-sim](https://github.com/yingchaotw/micromouse-sim) under the [MIT license](LICENSE). The original copyright notice is preserved.

This adaptation adds a two-leg rescue mission, four rescue maps, an editable SVG dashboard, obstacle-triggered replanning, a side-by-side planner comparison and reproducible tests. AI tools assisted with coding, test design and documentation.
