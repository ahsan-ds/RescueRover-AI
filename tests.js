// Optional developer checks. Run with "node tests.js" from this folder.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(__dirname+'/index.html','utf8');
const source = fs.readFileSync(__dirname+'/rover.js','utf8');
const {plans,layout,mission,compare,advance,neighbours,search,COLS,ROWS} = require('./rover.js');
for(const name of Object.keys(plans)) {
  assert.equal(plans[name].length,ROWS);
  assert.ok(plans[name].every(row=>row.length===COLS));
  const {base,survivor,walls}=layout(name);
  const {bfs,astar}=compare(base,survivor,walls);
  assert.ok(bfs.path.length>1);
  assert.equal(bfs.path.length,astar.path.length);
  for (const method of ['bfs','astar']) {
    const m=mission(layout(name));
    for(const dest of [survivor,base]) {
      const path=search(m.position,dest,m.walls,method).path;
      while(path.length>1) {
        const before=m.position;
        assert.notEqual(advance(m,path),'stop');
        assert.ok(neighbours(before).includes(m.position));
        assert.ok(!walls.has(m.position));
        path.shift();
      }
      assert.equal(m.position,dest);
      assert.equal(m.carrying,true);
      assert.equal(m.done,dest===base);
    }
    assert.equal(m.moves,2*(bfs.path.length-1));
  }
  console.log(name, 'steps',bfs.path.length-1,'BFS checked',bfs.expanded.size,'A* checked',astar.expanded.size);
}
const m=mission(layout('Open ground'));
const plan=()=>compare(m.position,m.survivor,m.walls);
const straight=plan().astar.path;
assert.equal(straight.length-1,14);
m.walls.add(straight[1]);
assert.equal(advance(m,straight),'stop');
assert.equal(plan().astar.path.length-1,16);
for(const next of neighbours(m.base))m.walls.add(next);
assert.equal(plan().bfs.path.length,0);
assert.equal(plan().astar.path.length,0);
assert.equal(m.moves,0);
assert.ok(!neighbours(COLS-1).includes(COLS));
// Fixed seed keeps the 100 random comparison maps reproducible.
let seed=42;
for(let i=0;i<100;i++) {
  const walls=new Set();
  for(let j=1;j<COLS*ROWS-1;j++) {
    seed=(1664525*seed+1013904223)>>>0;
    if(seed/4294967296<0.28) walls.add(j);
  }
  const {astar,bfs}=compare(0,COLS*ROWS-1,walls);
  assert.equal(bfs.path.length,astar.path.length);
  for(const {path} of [bfs,astar]) {
    assert.ok(!path.some(x=>walls.has(x)));
    assert.ok(path.every((v,k)=>!k||neighbours(path[k-1]).includes(v)));
  }
}
console.log('PASS — round trips, blocked routes, detours, borders and 100 generated maps');

// Optional headless UI checks (npm install --no-save jsdom@26).
if (process.argv.includes('--ui')) {
  const {JSDOM}=require('jsdom');
  const {window:w}=new JSDOM(html.replace('<script src="rover.js"></script>', () => '<script>'+source+'</script>'),{runScripts:'dangerously',beforeParse(win){const schedule=win.setInterval.bind(win);win.setInterval=(fn,ms)=>{if(ms===400)win.dispatchTick=fn;return schedule(fn,ms)};}});
  const el=id=>w.document.getElementById(id),c=id=>el(id).click(),txt=id=>el(id).textContent;
  const add=i=>w.document.querySelector('[data-id="'+i+'"]').dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,button:0}));
  assert.equal(w.document.querySelectorAll('.cell').length,187);
  assert.equal(txt('status'),'Ready');
  c('bfs');c('explored'); c('step'); assert.equal(txt('moves'),'1'); c('reset');
  c('go');assert.equal(txt('status'),'In motion');c('go');assert.equal(txt('status'),'Ready');
  for(let i=0;i<44;i++)c('step'); assert.equal(txt('status'),'Complete');assert.equal(txt('rescued'),'1/1');
  c('reset');c('astar');let s=el('scenario');s.value='Open ground';s.onchange();
  add(87); assert.equal(el('astar').children[1].textContent,'16');
  add(85);add(69);add(103);assert.equal(txt('status'),'No route');assert.ok(el('go').disabled);
  c('undo');assert.equal(txt('status'),'Ready');c('reset');
  w.document.querySelector('[data-tool=base]').click();add(7);assert.ok(w.document.querySelector('[data-id="7"]').getAttribute('aria-label').includes('rover'));
  s.value='Warehouse';s.onchange();c('go');add(19);assert.equal(txt('status'),'In motion');w.dispatchTick();assert.equal(txt('moves'),'1');c('go');assert.equal(txt('status'),'Paused');
  console.log('UI checks passed');w.close();
}
