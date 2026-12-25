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
  // A closed box, 20 by 18: window with a small head, label, legs 15 to 17.
  const tiny=(k,x,y)=>{
    const c=head(k,Math.round(x*2.5+1),y*2+1);
    if(!c||k=='b')return c||'d';
    if(k=='t')return y%2?'m':'g';
    if(k=='d')return c=='l'?'l':'h';
    return y==1||y==6||x<2||x>5||(y>2&&y<5&&x>2&&x<5)?'o':'d';
  };
  const small=(k,y0)=>runs(8,7,(x,y)=>tiny(k,x,y)).replace(/x="(\d+)" y="(\d+)"/g,(_,i,j)=>`x="${+i+1}" y="${+j+y0}"`);
  const front=(k,label,y)=>px(0,y,20,2,'b')+px(0,y+2,20,13,'m')+px(1,y+2,18,12,'b')+px(9,y,2,2,'m')+small(k,y+4)+sticker(label,9,y+4);
  const crate=(k,label)=>svg('0 0 20 18',front(k,label,0)+legs(15),crisp);
  // A packed rack, 20 by 36. A mixed one gets crossed tape instead of a label.
  const pack=(k,label,clean)=>svg('0 0 20 36',boxed(k,36)+px(9,16,3,20,'m')+(clean?sticker(label,5,22)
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
  // A house, 24 by 25: a roof on top of the box it is waiting for.
  const house=(k,label,next)=>svg('0 0 24 25',px(17,1,3,5,'b')+Array.from({length:9},(_,y)=>px(11-y*1.35,y,2+y*2.7,1.03,next?'h':'m')).join('')
    +'<g transform="translate(2 9)">'+front(k,label,0)+'</g>',crisp);
  const tag=label=>svg('0 0 11 7',sticker(label,0,0),crisp);

  const WORDS={HERE:word,OOPS:['###.###.##..###','#.#.#.#.#.#.#..','#.#.#.#.##..###','#.#.#.#.#.....#','###.###.#...###']};
  const sign=w=>svg('0 0 190 78','<rect width="190" height="78" fill="var(--m)"/>'+[0,1,2,3,4,5,6].map(y=>[...Array(17)].map((_,x)=>`<rect x="${x*11+2.5}" y="${y*11+1.5}" width="8" height="8" rx="2" fill="var(--${WORDS[w][y-1]?.[x-1]=='#'?'h':'b'})"/>`).join('')).join(''),'class="led"');

  PT.art = {
    colours:{d:'#12130f',l:'#f3ead6',h:'#e2382f',g:'#7f9a2e',p:'#f0a9a4',o:'#e0782a',b:'#8f9180',m:'#454d2b',n:'#25291a'}, // Moss
    // The pad character, labels, vehicles and houses are not on the style page yet.
    kinds:{t:'tree',d:'drop',b:'brain',p:'pad'}, labels, vehicles,
    parcel, crate, pack, vehicle, house, tag, sign, scene, courier:owl,
  };
})(globalThis);
