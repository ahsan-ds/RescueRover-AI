// RescueRover AI. BFS, A* and parent reconstruction adapted from
// yingchaotw/micromouse-sim, copyright (c) 2025 yingchao. See LICENSE.
// Cells have row-major IDs. Each legal move costs one unit.
const COLS = 17, ROWS = 11;
const plans = {
  'Warehouse': [
    '.................',
    '.B..###...###....',
    '....###...###.##.',
    '.##.....#.....##.',
    '.##.###.#.###....',
    '....###.#.###.##.',
    '.##.....#.....##.',
    '.##.###...###....',
    '....###.#.###.##.',
    '.##.....#......S.',
    '.................'
  ],
  'Collapsed block': [
    '....#.....#......',
    '.##.#.###.#.###S.',
    '..#...#...#...#..',
    '#.#####.#.###.##.',
    '#.....#.#..#.....',
    '###.#.#.##.#.###.',
    '....#...#....#...',
    '.######.######.#.',
    '......#...#....#.',
    '.B.##.###.#.####.',
    '...#......#......'
  ],
  'Field hospital': [
    '.................',
    '.###.#.#.#.#.###.',
    '.#S..#.#.#.#...#.',
    '.###.#.#.#.#.###.',
    '.....#...#.#.....',
    '##.#####.#.###.##',
    '.....#...#.......',
    '.###.#.#.#.#.###.',
    '.#...#.#.#.#..B#.',
    '.###.#.#.#.#.###.',
    '.................'
  ],
  'Open ground': Array.from({length:11}, (_,y) =>
    y===5 ? '.B.............S.' : '.................')
};
function layout(name) {
  const cells = plans[name].join('');
  const walls = new Set();
  [...cells].forEach((c,i) => { if (c==='#') walls.add(i); });
  return {base:cells.indexOf('B'), survivor:cells.indexOf('S'), walls};
}
function neighbours(i) {
  const a = [];
  if (i%COLS < COLS-1) a.push(i+1);
  if (i+COLS < COLS*ROWS) a.push(i+COLS);
  if (i%COLS > 0) a.push(i-1);
  if (i>=COLS) a.push(i-COLS);
  return a;
}
function distance(a,b) {
  return Math.abs(a%COLS-b%COLS)+Math.abs(Math.floor(a/COLS)-Math.floor(b/COLS));
}
function search(start, goal, walls, algorithm) {
  const open = [start], pending = new Set(open), expanded = new Set();
  const cost = Array(COLS*ROWS).fill(Infinity), parent = Array(COLS*ROWS).fill(null);
  cost[start] = 0;
  const h = i => distance(i,goal);
  // BFS keeps the FIFO order. A* orders by g+h, then by h on a tie.
  while (open.length) {
    if (algorithm==='astar') open.sort((a,b) => cost[a]+h(a)-cost[b]-h(b) || h(a)-h(b));
    const here = open.shift();
    pending.delete(here);
    expanded.add(here);
    if (here === goal) {
      const path = [];
      for (let i=goal; i!==null; i=parent[i]) path.push(i);
      return {path:path.reverse(), expanded};
    }
    for (const next of neighbours(here)) {
      if (walls.has(next) || expanded.has(next)) continue;
      const step = cost[here]+1;
      if (step >= cost[next]) continue;
      cost[next] = step;
      parent[next] = here;
      if (!pending.has(next)) {
        open.push(next);
        pending.add(next);
      }
    }
  }
  return {path:[],expanded};
}
function compare(start, goal, walls) {
  return {bfs:search(start,goal,walls,'bfs'), astar:search(start,goal,walls,'astar')};
}
function mission(map) {
  return {...map, position:map.base, carrying:false, done:false, moves:0, trail:[map.base]};
}
function target(m) { return m.carrying ? m.base : m.survivor; }
function advance(m, path) {
  if (m.done || path.length < 2 || path[0] !== m.position ||
      m.walls.has(path[1]) || !neighbours(m.position).includes(path[1])) return 'stop';
  m.position=path[1];
  m.moves++;
  m.trail.push(m.position);
  if (!m.carrying && m.position===m.survivor) {
    m.carrying=true;
    return 'pickup';
  }
  if (m.carrying && m.position===m.base) {
    m.done=true;
    return 'rescued';
  }
  return 'move';
}

// The test runner can import the planner without opening a browser.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {plans, layout, mission, compare, advance, neighbours, search, COLS, ROWS};
} else {
  startDashboard();
}

function startDashboard() {
  const $=id=>document.getElementById(id);
  const map=$('map'), N=COLS*ROWS;
  const point=i=>[i%COLS*40+20, Math.floor(i/COLS)*40+20];
  const at=i=>'translate('+point(i).join(' ')+')';
  const coords=list=>list.map(i=>point(i).join(',')).join(' ');
  const cellName=i=>'Column '+(i%COLS+1)+', row '+(Math.floor(i/COLS)+1);
  const scenario=$('scenario');
  for (const name of Object.keys(plans)) scenario.add(new Option(name,name));
  let m, routes, route, chosen='astar', tool='wall', undoStack=[], drag=null, focusAt=0;
  let interval=null, started=0, elapsed=0, running=false;
  const svgParts = `
  <defs>
   <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#25404f" stroke-width="1.4"/><circle r="2" fill="#426070"/></pattern>
   <linearGradient id="block" x2="0" y2="1"><stop stop-color="#536d80"/><stop offset="1" stop-color="#3b5266"/></linearGradient>
   <g id="rock"><rect x="-18" y="-17" width="36" height="36" rx="5" fill="#081a26"/><rect x="-18" y="-18" width="36" height="33" rx="5" fill="url(#block)"/><path d="M-13 -16H13" stroke="#7691a2" stroke-linecap="round"/><path d="M6 12l8-8m-2 8 2-2" stroke="#597384" stroke-width="2"/></g>
   <g id="human"><circle r="19" fill="#fa6c5840"/><circle r="15" fill="#ec634f" stroke="#ffab92" stroke-width="1.5"/><circle cy="-5" r="4" fill="#fff"/><path d="M-7 8V6Q-7 0 0 0T7 6V8Z" fill="#fff"/></g>
   <g id="bot"><rect x="-18" y="-13" width="8" height="28" rx="3" fill="#06151b" stroke="#90a6b0"/><rect x="10" y="-13" width="8" height="28" rx="3" fill="#06151b" stroke="#90a6b0"/><path d="M-14 -10V14 M14 -10V14" stroke-dasharray="2 3" stroke-width="5" stroke="#5b7887"/><rect x="-12" y="-16" width="24" height="32" rx="6" fill="#ffad3c" stroke="#ffdf8a"/><rect x="-9" y="-13" width="18" height="9" rx="3" fill="#16313c"/><path d="M-6 -9H-3M3 -9H6" stroke="#88ecf4" stroke-width="3" stroke-linecap="round"/><path d="M0 0V12M-6 6H6" stroke="#3b301f" stroke-width="4"/></g>
  </defs>
  <rect width="680" height="440" rx="6" fill="url(#grid)" stroke="#375466"/>
  <g id="art" pointer-events="none"></g>`;
  map.innerHTML=svgParts+Array.from({length:N},(_,i)=>`<rect data-id="${i}" class="cell" transform="${at(i)}" x="-19" y="-19" width="38" height="38" rx="4" fill="transparent" tabindex="${i===0?0:-1}" role="button"/>`).join('');
  const cells=Array.from(map.querySelectorAll('.cell'));
  function paint() {
    const projected = m.done ? [] : route;
    let art='';
    if ($('explored').checked) for(const i of routes[chosen].expanded)
      art+=`<rect transform="${at(i)}" x="-18" y="-18" width="36" height="36" fill="#215663" rx="4"/>`;
    for (const i of m.walls) art+='<use href="#rock" transform="'+at(i)+'"/>';
    const line=(ids,color,dash,width)=>`<polyline points="${coords(ids)}" fill="none" stroke="${color}" stroke-dasharray="${dash}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if(m.trail.length>1)art+=line(m.trail,'#5e99bd','none',4);
    if(projected.length>1)art+=line(projected,'#102d37','none',10)+line(projected,'#5ce1be','6 8',4);
    art+=`<g transform="${at(m.base)}"><rect x="-19" y="-19" width="38" height="38" rx="8" fill="#14494c" stroke="#61e3c4" stroke-width="2"/><path d="M-10 0L0 -9L10 0V9H-10Z" fill="#61e3c4"/><rect x="-3" y="2" width="6" height="7" fill="#134b4d"/></g>`;
    if(!m.carrying)art+='<use href="#human" transform="'+at(m.survivor)+'"/>';
    const next=route[1]??m.position, angle=({1:90,[-1]:-90,[COLS]:180,[-COLS]:0})[next-m.position]||0;
    art+='<use href="#bot" transform="'+at(m.position)+' rotate('+angle+')"/>';
    if(m.carrying)art+=`<g transform="${at(m.position)} translate(13 -12)"><circle r="9" fill="${m.done?'#208c72':'#ef604a'}"/><path d="M-4 0H4M0 -4V4" stroke="white" stroke-width="2.5"/></g>`;
    $('art').innerHTML=art;
    cells.forEach((el,i)=>el.setAttribute('aria-label',cellName(i)+', '+(i===m.position?'rover':i===m.base?'base':i===m.survivor&&!m.carrying?'survivor':m.walls.has(i)?'obstacle':'clear')));
  }
  function clock() {
    const sec=Math.floor((elapsed+(running?performance.now()-started:0))/1000);
    $('time').textContent=[Math.floor(sec/60),sec%60].map(x=>String(x).padStart(2,'0')).join(':');
  }
  function pause(){
    if(running) elapsed+=performance.now()-started;
    running=false;
    clearInterval(interval);
    clock();
  }
  function plan(){
    routes=compare(m.position,target(m),m.walls);
    route=routes[chosen].path.slice();
    if(!route.length) pause();
  }
  function render() {
    const blocked=!route.length&&!m.done,locked=m.moves>0||running;
    $('status').textContent=m.done?'Complete':blocked?'No route':running?'In motion':m.moves?'Paused':'Ready';
    $('status').classList.toggle('warn',blocked);
    $('objective').textContent=m.done?'Survivor rescued':blocked?'Path blocked':m.carrying?'Return to base':'Reach the survivor';
    $('message').textContent=m.done?'The rover delivered the survivor to base in '+m.moves+' moves.':blocked?'Remove an obstacle to open a route. The rover has stopped safely.':m.carrying?'Survivor on board. Follow the green route back to the base.':tool!=='wall'?'Select an empty cell to move the '+tool+'.':running?'Add an obstacle across the route to see the rover replan.':'Click or drag to edit obstacles. The red marker shows the survivor.';
    $('moves').textContent=m.moves;
    $('rescued').textContent=m.done?'1/1':'0/1';
    $('go').textContent=m.done?'Run again':running?'Pause mission':m.moves?'Resume mission':'Start rescue';
    $('go').disabled=blocked;
    $('step').disabled=running||m.done||blocked;
    $('undo').disabled=!undoStack.length||m.done;
    document.querySelectorAll('[data-tool]').forEach(btn=>{
      btn.disabled=m.done||(locked&&btn.dataset.tool!=='wall');
      btn.setAttribute('aria-pressed',String(btn.dataset.tool===tool));
    });
    for(const id of ['bfs','astar']){
      const btn=$(id), spans=btn.querySelectorAll('span'), r=routes[id];
      btn.setAttribute('aria-pressed',String(id===chosen));
      btn.disabled=m.done;
      spans[0].textContent=r.path.length?r.path.length-1:'—';
      spans[1].textContent=r.expanded.size;
    }
    const diff=routes.bfs.expanded.size-routes.astar.expanded.size;
    $('insight').textContent=blocked?'Neither planner can reach the target.':(diff===0?'Both planners checked the same number of cells.':(diff>0?'A*':'BFS')+' checked '+Math.abs(diff)+' fewer cells for the same shortest distance.')+' Counts are from the last plan.';
    clock();paint();
  }
  function reset(mapData) {
    pause();elapsed=0;m=mission(mapData);undoStack=[];tool='wall';drag=null;plan();render();
  }
  function tick(){
    const event=advance(m,route);
    if(event==='stop'){pause();plan();}
    else {
      route.shift();
      if(event==='pickup')plan();
      if(event==='rescued')pause();
    }
    render();
  }
  function schedule(){
    clearInterval(interval);
    interval=setInterval(tick,Number($('speed').value));
  }
  $('go').onclick=()=>{
    if(m.done)reset(m);
    if(running)pause();
    else if(route.length){tool='wall';running=true;started=performance.now();schedule();}
    render();
  };
  $('step').onclick=()=>{tool='wall';tick();};
  $('reset').onclick=()=>reset(m);
  scenario.onchange=()=>reset(layout(scenario.value));
  $('speed').onchange=()=>{if(running)schedule();};
  $('explored').onchange=paint;
  for (const id of ['bfs','astar']) $(id).onclick=()=>{chosen=id;plan();render();};
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;render();});
  function edit(i,add){
    if(m.done || i===m.position || i===m.base || i===m.survivor)return;
    if(tool==='wall'){
      if(add===m.walls.has(i))return;
      undoStack.push({i,add});
      add?m.walls.add(i):m.walls.delete(i);
    }else{
      if(m.moves||running||m.walls.has(i))return;
      m[tool]=i;
      if(tool==='base'){m.position=i;m.trail=[i];}
      tool='wall';undoStack=[];
    }
    plan();render();
  }
  $('undo').onclick=()=>{
    const {i,add}=undoStack.pop();
    if(add)m.walls.delete(i);
    else if(i!==m.position)m.walls.add(i);
    plan();render();
  };
  map.addEventListener('pointerdown',e=>{
    const i=e.target.dataset.id;
    if(i==null||e.button!==0)return;
    e.preventDefault();
    drag=tool==='wall'?!m.walls.has(+i):null;
    edit(+i,drag);
  });
  map.addEventListener('pointermove',e=>{
    if(drag===null||!e.buttons)return;
    const el=document.elementFromPoint(e.clientX,e.clientY);
    if(el?.dataset.id!=null)edit(+el.dataset.id,drag);
  });
  for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,()=>{drag=null;});
  map.onkeydown=e=>{
    const i=Number(e.target.dataset.id);
    if(e.key==='Enter'||e.key===' '){e.preventDefault();edit(i,!m.walls.has(i));return;}
    const next=i+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-COLS,ArrowDown:COLS})[e.key];
    if(!Number.isFinite(next))return;
    e.preventDefault();
    if(neighbours(i).includes(next)){
      cells[i].tabIndex=-1;cells[next].tabIndex=0;cells[next].focus();
    }
  };
  $('help').onclick=()=>$('guide').showModal();
  $('close').onclick=()=>$('guide').close();
  setInterval(clock,250);
  reset(layout(scenario.value));
}
