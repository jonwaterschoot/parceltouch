/* Night garden look: colours, sprites and the background scene.
   Taken from the project's style page (styles/style-options.html). To change the look, replace this file only.
   The rest of the game only uses what PT.art lists at the end of this file.
   Colour letters: d dark, l light, h red, g green, p pink, o orange, b box, m moss, n night. */
(function (root) {
  const PT = root.PT = root.PT || {};
  const svg=(vb,s,x='')=>`<svg viewBox="${vb}" aria-hidden="true" ${x}>${s}</svg>`;
const runs=(w,h,f)=>{let o='';for(let y=0;y<h;y++)for(let x=0;x<w;){const c=f(x,y);let n=1;while(x+n<w&&f(x+n,y)===c)n++;if(c)o+=`<rect x="${x}" y="${y}" width="${n}" height="1.03" fill="var(--${c})"/>`;x+=n}return o};
const half={d:[1,1,2,2,3,4,5,6,7,7,8,8,8,7,6],t:[1,1,2,2,3,3,4,4,5,5,6,6,7,7,8],b:[4,6,7,8,8,9,9,9,9,9,8,8,7,6,4],p:[0,0,5,7,8,9,9,8,8,9,9,8,8,7,6]};
const folds=['.........#........','....##...#..###...','..##..#..#.#...#..','.#...#...#.#.#..#.','.#.#...#.#...##...','...###.#.#.#....#.','.#.....#.#.####...','..##.##..#......#.','#...#....#.##.##..','..#...##.#...#....','..###..#.#.#...#..','....#....#..##....','...##.#..#.....#..','......#..#..##....','.........#........'];
const head=(k,x,y)=>{const w=half[k][y],d=x-10;if(w===undefined||d<-w||d>=w)return'';if(k=='b')return folds[y][x-1]=='#'?'h':(d>4&&(x+y)%2?'h':'p');if(k=='d')return d==-w+2&&y>6&&y<12?'l':d>w*.25&&(x+y)%2?'n':'h';if(k=='p'){const e=Math.hypot(d+5,(y-14)*1.3);return d<-w+1||d>w-2||y<3?'o':(e|0)%4==3?'o':(d+y)%2?'n':'m'}return y%4==3?'m':d>w*.2&&(x+y)%2?'m':'g'};
const owlG=['l.........l','ll.l...l.ll','.lllllllll.','.ldddldddl.','.ldldldldl.','.ldddldddl.','.llllolllll','lllllllllll','ll.ldldl.ll','l.lllllll.l','..lllllll..','...o...o...','..bbbdbbb..','..bbbdbbb..','..bbbbbbb..'];
const owl=svg('0 0 11 15',runs(11,15,(x,y)=>owlG[y][x]=='.'?'':owlG[y][x]),'shape-rendering="crispEdges"');
const duck=svg('2 0.5 10 10',[[2,6,8,'o',2],[3,8,6,'o',1],[6,2,4,'o',4],[10,4,2,'h',1],[8,3,1,'d',1],[3,6,3,'p',1]].map(([x,y,w,k,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${k})"/>`).join(''),'shape-rendering="crispEdges"'); // as DUCK in js/yard.js
const word=['#.#.###.##..###','#.#.#...#.#.#..','###.##..##..##.','#.#.#...#.#.#..','#.#.###.#.#.###'];
const walk={t:['...#...','...#...','..###..','..###..','.#####.','.#e#e#.','#######','..bbb..','..bbb..','.bbbbb.','..b.b..'],r:['.......','..###..','.#####.','#######','#e##e##','#######','.#####.','..bbb..','..bbb..','.bbbbb.','..b.b..']};
const back=document.createElement('canvas'); // everything that stands still, drawn once
const scene=(c,T,tearing)=>{const x=c.getContext('2d'),cs=getComputedStyle(c),V={};for(const n of 'dlhgpobmn')V[n]=cs.getPropertyValue('--'+n).trim();const r=(a,b,w,h,f)=>{x.fillStyle=V[f];x.fillRect(a|0,b|0,w,h)};
const top=i=>Math.round(104-30*Math.exp(-(((i-172)/30)**2))-7*Math.exp(-(((i-40)/38)**2)));
if(!back.width||back.width!=240){back.width=240;back.height=140;const pen=back.getContext('2d'),r=(a,b,w,h,f)=>{pen.fillStyle=V[f];pen.fillRect(a|0,b|0,w,h)};
r(0,0,240,140,'d');for(let y=30;y<112;y++)for(let i=0;i<240;i++){const s=y<60?8:y<86?4:2;if((i+(y%2)*(s/2))%s==0&&y%(s/2)==0)r(i,y,1,1,'n')}
const arc=(a,b,h,f,t)=>{for(let k=0;k<=160;k++){const u=k/160*Math.PI;r((a+b)/2-Math.cos(u)*(b-a)/2,102-Math.sin(u)*h,t,t,f)}r(a-1,96,4,9,f);r(b-1,96,4,9,f)};
arc(18,78,42,'m',2);
const tree=(a,h,f)=>{for(let y=0;y<h;y++){const w=1+(y*.32|0);r(a-w,top(a)-h+y,w*2,1,y%4==3?'n':f)}r(a-1,top(a),2,3,'b')};
for(let i=0;i<240;i++){const t=top(i);r(i,t,1,140-t,'m');for(let y=t;y<140;y++)if((i*31+y*17+(i*y)%7)%9<(y<t+3?6:y<t+12?2:.5))r(i,y,1,1,'g')}
for(const R of[16,22,28])for(let k=0;k<90;k++){const u=k/90*Math.PI;const a=172-Math.cos(u)*R*1.3,b=112-Math.sin(u)*R*.8;if(b>top(a)+2&&k%30>3)r(a,b,1,1,'n')}
tree(140,18,'g');tree(212,24,'g');tree(224,17,'g');tree(12,22,'g');tree(98,20,'g');arc(36,122,34,'g',2);
[[58,8],[70,11],[84,7],[232,9]].forEach(([a,h])=>{for(let y=0;y<h;y++){const w=y<h*.6?Math.ceil(y*.5):Math.ceil((h-y)*.7+.6);r(a-w,top(a)-h+y+2,w*2,1,'h')}});
const by=63;for(let y=-12;y<=12;y++)for(let i=-13;i<13;i++)if(i*i+y*y<150){const f=i==0||Math.sin(i*.9+Math.sin(y*.7)*2.2)+Math.cos(y*1.05+Math.sin(i*.6)*2)>1;r(172+i,by+y,1,1,f?'h':i>6&&(i+y)%2?'h':'p')}
}
x.drawImage(back,0,0);
const by=63,sh=(T%50)<44;if(sh){r(165,by,3,3,'l');r(176,by,3,3,'l')}
const mv=(T>>2)%88,go=(o,g,f)=>{const a=80+(mv<44?mv:88-mv)+o,b=top(a+3)-11;g.forEach((q,y)=>[...q].forEach((e,i)=>{if(e!='.'&&!(y==10&&(T>>2)%2&&i==2))r(a+i,b+y,1,1,e=='#'?f:e=='e'?'l':'b')}))};go(0,walk.t,'g');go(11,walk.r,'p');
for(let i=0;i<34;i++)r((i*53+Math.sin(T/20+i)*4+240)%240,139-((i*37+T*(.12+i%3*.08))%139),1,1,i%4?'o':'l');
if(tearing>0)for(let i=0;i<8;i++){const y=(i*31+tearing*17)%134,h=2+i%4,d=((i*13+tearing*7)%25)-12;x.drawImage(c,0,y,240,h,d,y,240,h);if(i%3==0)r((i*41+tearing*29)%200,y,26,1,i%2?'l':'h')}};

  const px=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${f})"/>`;
  const crisp='shape-rendering="crispEdges"';
  // Labels, 11 by 7 pixels: colour and shape both differ, so they can be told apart without colour.
  const labels=[
    {name:'heart',bg:'l',fg:'h',art:['.##.##.','#######','.#####.','..###..','...#...']},
    {name:'star',bg:'o',fg:'d',art:['...#...','..###..','#######','..###..','...#...']},
    {name:'moon',bg:'d',fg:'l',art:['..####.','.##....','.##....','.##....','..####.']},
  ];
  const sticker=(n,x,y)=>{const s=labels[n];return px(x,y,11,7,s.bg)+runs(7,5,(i,j)=>s.art[j][i]=='#'?s.fg:'').replace(/x="(\d+)" y="(\d+)"/g,(_,i,j)=>`x="${+i+x+2}" y="${+j+y+1}"`)};
  const eyes=y=>'<g class="eyes">'+px(6,y,3,3,'l')+px(12,y,3,3,'l')+px(7,y+1,1,1,'d')+px(13,y+1,1,1,'d')+'</g>';
  const legs=y=>'<g class="legs">'+px(5,y,2,2,'b')+px(13,y,2,2,'b')+px(4,y+2,3,1,'b')+px(13,y+2,3,1,'b')+'</g>';
  const eyeRow=k=>k=='t'||k=='p'?10:8;
  const boxed=(k,h)=>runs(20,h,(x,y)=>y<15?head(k,x,y):y==15?'b':x<1||x>18?'':x>15&&(x+y)%2?'m':'b');
  // An open box, 20 by 27: head 0 to 14, box 15 to 23, legs 24 to 26.
  const parcel=(k,label)=>svg('0 0 20 27',boxed(k,24)+sticker(label,4,17)+eyes(eyeRow(k))+legs(24),crisp);
  // Stages 3 to 5 show smaller boxes, so their art has twice as many pixels: heads of 18 by 22 and larger labels.
  // One path per colour keeps a full screen of them light on a phone.
  const paths=(w,h,f)=>{
    const by={};
    for(let y=0;y<h;y++)for(let x=0;x<w;){const c=f(x,y);let n=1;while(x+n<w&&f(x+n,y)===c)n++;if(c)by[c]=(by[c]||'')+`M${x} ${y}h${n}v1.03h-${n}z`;x+=n}
    return Object.entries(by).map(([c,d])=>`<path d="${d}" fill="var(--${c})"/>`).join('');
  };
  const at=(x,y,s,k=1)=>`<g transform="translate(${x} ${y})${k==1?'':` scale(${k})`}">${s}</g>`;
  // Half the width of each row, top to bottom, and the first row.
  const fineHalf={
    d:[0,[1,1,1,2,2,3,3,4,5,5,6,7,7,8,8,9,9,9,9,8,7,5]],
    t:[0,[1,1,2,2,2,3,3,4,4,4,5,5,6,6,6,7,7,8,8,8,9,9]],
    b:[2,[3,5,7,7,8,8,9,9,9,9,9,9,8,8,7,7,5,3]],
    p:[2,[4,6,8,9,9,9,8,8,7,7,8,8,9,9,9,8,8,7]],
  };
  const fineFolds=[
    '.........#........','.........#........','....###..#.###....','...#...#.#....#...','..#..#...#.#..#...','.....#...##...#.#.',
    '.#...###.#...#..#.','.##....#.#..#...#.','...#.....#..#.##..','#...##...#...#....','#.....#.##.......#','..##..#..#..###...',
    '.#....#..#.#...#..','.#..##...#.#.#.#..','...#.....#...#....','....###..#.##.....','.........#........','.........#........'];
  const fine=(k,x,y)=>{
    const [y0,rows]=fineHalf[k],w=rows[y-y0],d=x-9;
    if(w===undefined||d<-w||d>=w)return'd';
    const shade=d>w*.3&&(x+y)%2;
    if(k=='b')return fineFolds[y-y0][x]=='#'||(d>6&&shade)?'h':'p';
    if(k=='d')return y>11&&y<18&&d==-w+2||y>13&&y<16&&d==-w+3?'l':shade?'n':'h';
    if(k=='t')return y%4==3?'n':shade?'m':'g';
    if(d==-w||d==w-1||y==y0||y==y0+rows.length-1)return'o';
    return (Math.hypot(d+3,(y-13)*1.2)|0)%4==1?'n':'o';
  };
  const fineLabels=[
    ['..###...###..','.#####.#####.','#############','#############','#############','.###########.','..#########..','...#######...','....#####....','.....###.....','......#......'],
    ['.......#.......','.......#.......','......###......','......###......','.....#####.....','###############','.#############.','...#########...','....#######....','....#######....','...#########...','...####.####...','..###.....###..','..#.........#..'],
    ['....#####....','..#####......','.#####.......','.####........','#####........','#####........','#####........','#####........','######.....#.','.#####....##.','.###########.','...#######...'],
  ];
  const fineSticker=(n,w,h)=>{const a=fineLabels[n],i=(w-a[0].length)>>1,j=(h-a.length)>>1;return paths(w,h,(x,y)=>a[y-j]?.[x-i]=='#'?labels[n].fg:labels[n].bg)};
  // The front of a closed box, 40 by 30: lid 0 to 4, window with the head left, label right.
  const front=(k,label)=>paths(40,30,(x,y)=>y<5?(x>17&&x<22?'m':'b'):x<1||x>38?'':y==5?'m':y>6&&y<29&&x>1&&x<20?fine(k,x-2,y-7):y>6&&y<29&&x>20&&x<38?'':'b')+at(21,7,fineSticker(label,17,22));
  const crate=(k,label)=>svg('0 0 40 36',front(k,label)+at(0,30,legs(0),2),crisp);
  // A packed rack, 20 by 36. A mixed one gets crossed tape instead of a label.
  // small: the rack comes from a stage with small boxes, so it keeps their label.
  const pack=(k,label,clean,small)=>svg('0 0 20 36',boxed(k,36)+px(9,16,3,20,'m')+(clean?small?at(4.5,21.5,fineSticker(label,23,17),.5):sticker(label,5,22)
    :Array.from({length:12},(_,i)=>px(4+i,20+i,2,2,'h')+px(15-i,20+i,2,2,'h')).join(''))+eyes(eyeRow(k)),crisp);
  // Vehicles, 26 by 13, in the colour of the kind they take.
  const wheel=x=>[[x,9,4,4,'b'],[x+1,10,2,2,'d']];
  const vehicles={
    p:{name:'car',art:[[5,2,13,5,'o'],[0,6,26,5,'o'],[7,3,4,3,'n'],[12,3,5,3,'n'],[24,7,2,2,'l'],...wheel(4),...wheel(18)]},
    t:{name:'truck',art:[[0,0,17,10,'g'],[2,2,13,1,'m'],[2,5,13,1,'m'],[18,3,7,7,'l'],[21,4,4,3,'n'],...wheel(3),...wheel(19)]},
    b:{name:'plane',art:[[8,2,6,3,'h'],[2,5,21,4,'p'],[23,6,3,2,'p'],[0,1,3,6,'h'],[9,9,9,2,'h'],[12,11,5,1,'h'],[6,6,2,1,'d'],[10,6,2,1,'d'],[14,6,2,1,'d'],[19,5,3,2,'n']]},
    d:{name:'boat',art:[[0,7,26,2,'h'],[2,9,22,2,'h'],[4,11,18,2,'h'],[5,3,9,4,'l'],[6,4,2,2,'n'],[10,4,2,2,'n'],[17,0,1,7,'b'],[18,0,5,3,'o']]},
  };
  const vehicle=k=>svg('0 0 26 13',vehicles[k].art.map(r=>px(...r)).join(''),crisp);
  // A house, 48 by 48: a roof on top of the box it is waiting for.
  const house=(k,label,next)=>svg('0 0 48 48',paths(48,18,(x,y)=>Math.abs(x-23.5)<2+y*1.27?(next?'h':'m'):x>33&&x<40&&y>1?'b':'')
    +at(4,18,front(k,label)),crisp);
  // What a vehicle at a dock wants or holds: the front of a box without legs.
  const load=(k,label)=>svg('0 0 40 30',front(k,label),crisp);
  const tag=label=>svg('0 0 23 16',fineSticker(label,23,16),crisp);

  // Travel scenes on a canvas 120 pixels high, any width. t runs from 0 to 1.
  // leg: 0 the owl flies a box, 1 truck, 2 plane and 3 car past the houses. The front door is in js/studio.js.
  const journey=(c,leg,t)=>{
    const W=c.width,H=120,x=c.getContext('2d'),C=PT.art.colours,f=t*30|0;
    const r=(a,b,w,h,k)=>{x.fillStyle=C[k];x.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h))};
    const sprite=(list,a,b,s)=>list.forEach(([i,j,w,h,k])=>r(a+i*s,b+j*s,w*s,h*s,k));
    const grid=(rows,a,b,s)=>rows.forEach((q,j)=>[...q].forEach((k,i)=>{if(k!='.')r(a+i*s,b+j*s,s,s,k)}));
    const pine=(a,b,h,k)=>{for(let y=0;y<h;y++){const w=1+(y*.36|0);r(a-w,b-h+y,w*2,1,y%4==3?'n':k)}r(a-1,b,2,3,'b')};
    const box=(a,b)=>{r(a,b,20,4,'b');r(a+1,b+4,18,12,'b');r(a+9,b,2,16,'m');r(a+4,b+6,12,7,'l');heartArt.forEach((q,j)=>[...q].forEach((k,i)=>{if(k=='#')r(a+6+i,b+7+j,1,1,'h')}))};
    r(0,0,W,H,'d');
    for(let y=6;y<84;y+=8)for(let i=(y/8%2)*4;i<W;i+=8)r(i,y,1,1,'n');
    for(let i=0;i<14;i++)r(((i*53-t*40)%W+W)%W,(i*37)%62+4,1,1,i%3?'o':'l');
    const run=t*(leg==2?420:300),wrap=(a,gap,n)=>((a*gap-run*n)%(Math.ceil(W/gap+2)*gap)+Math.ceil(W/gap+2)*gap)%(Math.ceil(W/gap+2)*gap)-gap;
    for(let i=0;i<W;i++){const h=16+8*Math.sin((i+run*.25)/23)+5*Math.sin((i+run*.25)/9);r(i,96-h,1,h+24,'n')}
    const count=gap=>Math.ceil(W/gap+2);
    if(leg==2){for(let i=0;i<count(56);i++){const a=wrap(i,56,.5),b=18+(i*29)%44;r(a,b,22,4,'b');r(a+5,b-3,11,3,'b');r(a+3,b+4,14,2,'m')}for(let i=0;i<count(26);i++)pine(wrap(i,26,.35),112,9+(i*7)%5,'m')}
    else if(leg==3)for(let i=0;i<count(44);i++){const a=wrap(i,44,.6);for(let y=0;y<12;y++)r(a+15-y*1.4,58+y,2+y*2.8,1,i%3?'m':'h');r(a+3,70,26,30,i%2?'b':'m');r(a+7,76,7,8,i%4==1?'n':'o');r(a+18,76,7,8,'o');r(a+13,88,7,12,'n')}
    else for(let i=0;i<count(24);i++)pine(wrap(i,24,.6),98,22+(i*11)%14,'g');
    if(leg!=2){r(0,98,W,22,'m');for(let i=0;i<W;i++)if((i+(run|0))*7%11<4)r(i,98,1,1+(i+(run|0))%3,'g');if(leg){r(0,104,W,10,'n');for(let i=0;i<count(16);i++)r(wrap(i,16,1),108,8,1,'l')}}
    // In from the left, a slow middle, out to the right.
    const e=t<.3?1-(1-t/.3)**2:t>.72?1+((t-.72)/.28)**2:1,w=52,a=-w+(W/2+w/2)*e,bob=f%4<2?0:1;
    if(leg==0){const y=20+Math.sin(t*14)*4;grid(owlG.slice(0,12),a+15,y,2);const u=f%6<3?-4:3;r(a+7,y+12+u,8,4,'l');r(a+37,y+12+u,8,4,'l');r(a+25,y+24,1,9,'o');box(a+16,y+33)}
    if(leg==1||leg==3){const v=vehicles[leg==1?'t':'p'],b=82+bob;grid(owlG.slice(0,12),a+(leg==1?10:14),b-(leg==1?24:20),2);sprite(v.art,a,b,2)}
    if(leg==2){const b=46+Math.sin(t*12)*5;grid(owlG.slice(0,10),a+17,b-14,2);sprite(vehicles.b.art,a,b,2)}
  };
  const heartArt=labels[0].art;

  // The picture of the intro, 208 by 92: Jon's custom Audrey, a moss panel with 3D printed knobs. T counts frames of 60 ms.
  // The tree and brain knobs stand there from the start. The drops fall in, and then the others look up.
  const KNOBS=[ // kind, middle, foot, height, frame in which it lands (0: there already), eyes
    ['t',66,45,19,0],['d',110,44,16,14],['b',154,47,20,0,1],['d',186,46,14,38],
    ['b',34,62,30,0,1],['d',86,59,19,26],['t',126,61,24,0,1],['d',166,64,24,50],['d',62,71,17,62],['t',104,73,18,0]];
  const knobs=(c,T)=>{
    const W=c.width,H=c.height,x=c.getContext('2d'),C=PT.art.colours;
    const r=(a,b,w,h,k)=>{x.fillStyle=C[k];x.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h))};
    r(0,0,W,H,'d');
    for(let y=4;y<30;y+=6)for(let i=(y/6&1)*4;i<W;i+=8)r(i,y,1,1,'n');
    // The panel seen from the front and a bit above: moss on top, a wooden front with its grain.
    const TOP=34,EDGE=76,left=y=>8-(y-TOP)*.12;
    for(let y=TOP;y<EDGE;y++)for(let i=Math.round(left(y));i<W-left(y);i++){const n=(i*31+y*17+(i*y)%7)%9;r(i,y,1,1,n<1?'g':'m')}
    for(let y=EDGE;y<EDGE+10;y++)for(let i=3;i<W-3;i++)r(i,y,1,1,y==EDGE?'d':(i+y*13)%29<9&&y%3==1?'m':'b');
    r(3,EDGE+10,W-6,1,'n');
    const landed=k=>T>=k[4],ring=(a,b,R,k)=>{for(let i=0;i<R*7;i++){const u=i/(R*7)*Math.PI*2,p=a+Math.cos(u)*R,q=b+Math.sin(u)*R*.42;if(q>TOP&&q<EDGE-1&&i%(R*2)>2)r(p,q,1,1,k)}};
    for(const k of KNOBS){const w=k[3]*.45;ring(k[1],k[2]-1,w+3,'n');if(k[3]>18)ring(k[1],k[2]-1,w+7,'n');
      const since=T-k[4];if(k[4]&&since>=0&&since<10)ring(k[1],k[2]-1,w+3+since,since<5?'l':'o')}
    // A patch cable in the back.
    for(let i=0;i<=120;i++){const u=i/120*Math.PI;r(118-Math.cos(u)*28,40-Math.sin(u)*32,2,2,'b')}
    r(89,37,4,6,'b');r(145,37,4,6,'b');
    const all=KNOBS.every(landed),next=KNOBS.filter(k=>k[4]>T).sort((a,b)=>a[4]-b[4])[0];
    for(const [k,mid,foot,h,land,eyes] of KNOBS){
      const since=T-land,w=Math.round(h*18/22);
      if(since<-9)continue;
      const y=foot-h-(since<0?(1-(1+since/9)**2)*foot:land&&since<7?[0,3,4,4,3,1,0][since]:0);
      if(since>=0||!land)r(mid-w*.3,foot-1,w*.6,2,'n');
      if(k=='t')for(let j=0;j<h;j++){const q=fineHalf.t[1][(j+.5)*22/h|0]*w/18+1;r(mid-q,y+j,q*2,1,'d')} // a dark edge, or the tree is lost in the moss
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const p=(i+.5)*18/w|0,q=(j+.5)*22/h|0,f=fine(k,p,q);
        if(f!='d')r(mid-w/2+i,y+j,1,1,k=='t'&&j%4==3?'n':f);
      }
      if(!eyes)continue;
      const e=h>25?4:3,b=y+h*(k=='t'?.62:.45),look=all?[0,-1,0,1][(T>>4)%4]:next?Math.sign(next[1]-mid):0;
      for(const s of [-1,1]){const a=mid+s*h*.16-e/2;if((T+mid)%70<3)r(a,b+1,e,1,'n');else{r(a,b,e,e,'l');r(a+1+look*(e>3?1:.6),b+(all?1:0),e>3?2:1,e>3?2:1,'d')}}
    }
    for(let i=0;i<12;i++)r((i*53+Math.sin(T/40+i)*4+W)%W,H-1-((i*37+T*(.1+i%3*.05))%H),1,1,i%4?'o':'l');
  };

  // The two walkers from the background, 7 by 11. They do the work during autoplay.
  const walker=(g,f)=>svg('0 0 7 11',runs(7,11,(x,y)=>({'.':'','#':f,e:'l'})[g[y][x]]??'b'),crisp);
  const WORDS={HERE:word,OOPS:['###.###.##..###','#.#.#.#.#.#.#..','#.#.#.#.##..###','#.#.#.#.#.....#','###.###.#...###']};
  const sign=w=>svg('0 0 190 78','<rect width="190" height="78" fill="var(--m)"/>'+[0,1,2,3,4,5,6].map(y=>[...Array(17)].map((_,x)=>`<rect x="${x*11+2.5}" y="${y*11+1.5}" width="8" height="8" rx="2" fill="var(--${WORDS[w][y-1]?.[x-1]=='#'?'h':'b'})"/>`).join('')).join(''),'class="led"');

  // The sign for cones, the game money: a yen sign with its arms down, 10 by 11. The OLED has a smaller one in firmware/display/screen.cpp.
  const CONE=['....##....','...####...','..##..##..','.##....##.','##..##..##','....##....','.########.','....##....','.########.','....##....','....##....'];
  const cone='<svg class="cone" viewBox="0 0 10 11" role="img" aria-label="cones" shape-rendering="crispEdges" fill="currentColor"><path d="'+CONE.map((s,y)=>[...s].map((c,x)=>c=='#'?`M${x} ${y}h1v1h-1z`:'').join('')).join('')+'"/></svg>';
  // Writes a text in which ¤ stands for that sign.
  const write=(el,text)=>{
    el.textContent='';
    for(const part of text.split(/(¤[\d.]*)/)){
      if(part[0]!='¤'){el.append(part);continue}
      const amount=document.createElement('span');
      amount.className='amount';amount.innerHTML=cone;amount.append(part.slice(1));el.append(amount);
    }
  };

  PT.art = {
    colours:{d:'#12130f',l:'#f3ead6',h:'#e2382f',g:'#7f9a2e',p:'#f0a9a4',o:'#e0782a',b:'#8f9180',m:'#454d2b',n:'#25291a'}, // Moss
    // The pad character, labels, vehicles and houses are not on the style page yet.
    kinds:{t:'tree',d:'drop',b:'brain',p:'pad'}, labels, vehicles,
    head, parcel, crate, pack, vehicle, house, load, tag, sign, scene, journey, knobs, write, duck, courier:owl, crew:[walker(walk.t,'g'),walker(walk.r,'p')],
  };
})(globalThis);
