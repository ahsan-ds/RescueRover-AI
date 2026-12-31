"""Check the JavaScript routes with an independent Python implementation of Dijkstra."""
import heapq
import json
import subprocess
from pathlib import Path

# Ask the actual simulator for the map and its two paths. No browser is needed.
EXPORT = """
const r = require('./rover.js');
const cases = [];
for (const name of Object.keys(r.plans)) {
  const {base, survivor, walls} = r.layout(name);
  for (const [start, goal] of [[base, survivor], [survivor, base]]) {
    const {astar, bfs} = r.compare(start, goal, walls);
    cases.push({name, start, goal, walls:[...walls], paths:[astar.path, bfs.path]});
  }
}
console.log(JSON.stringify(cases));
"""


def distance(start, goal, walls):
    queue = [(0, start)]
    visited = set()
    while queue:
        cost, cell = heapq.heappop(queue)
        if cell in visited:
            continue
        if cell == goal:
            return cost
        visited.add(cell)
        row, col = divmod(cell, 17)
        for y, x in [(row-1, col), (row+1, col), (row, col-1), (row, col+1)]:
            if 0 <= y < 11 and 0 <= x < 17:
                candidate = 17*y + x
                if candidate not in walls and candidate not in visited:
                    heapq.heappush(queue, (cost+1, candidate))
    return None


def main():
    data = subprocess.check_output(
        ['node', '-e', EXPORT], cwd=Path(__file__).resolve().parent, text=True
    )
    cases = json.loads(data)
    checked = 0
    for case in cases:
        start, goal = case['start'], case['goal']
        walls = set(case['walls'])
        expected = distance(start, goal, walls)
        for path in case['paths']:
            if not path or (path[0], path[-1]) != (start, goal) or len(path)-1 != expected:
                raise ValueError(f"Wrong endpoints or length on {case['name']}")
            for a, b in zip(path, path[1:]):
                y, x = divmod(a, 17)
                v, u = divmod(b, 17)
                if b in walls or not 0 <= b < 187 or abs(y-v)+abs(x-u) != 1:
                    raise ValueError(f"Illegal move from {a} to {b}")
            checked += 1
        print(case['name'], start, 'to', goal, '-', expected, 'steps')
    if checked != 16:
        raise ValueError('Expected four maps, two directions and two planners')
    print('PASS - all 16 routes matched Dijkstra')


if __name__ == '__main__':
    main()
