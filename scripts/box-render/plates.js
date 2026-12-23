// печатные формы и формы отделки, 130 px/см; лист x -9.5..32, y -10..27 см
const {chromium}=require('playwright');const fs=require('fs');
const S=+process.argv[2]||130,X0=-9.5,Y1=27,SW=41.5,SH=37,W=12,H=17,D=5;
const logo=fs.readFileSync('../../public/img/header/logo.svg','utf8').replace(/<svg[^>]*>|<\/svg>/g,'').replace(/fill="(?!none)[^"]*"/g,'fill="#fff"');
const L=(cx,cy,w)=>{const k=w/89;return `<g transform="translate(${cx-w/2} ${-cy-24*k}) scale(${k})">${logo}</g>`};
const rect=(x,y,w,h,f)=>`<rect x="${x}" y="${-y-h}" width="${w}" height="${h}" ${f}/>`;
const B=.35; // вылет под обрез
const area=f=>rect(-6.5-B,-7-B,36+2*B,31+2*B,f);
const reg=[[-8.6,8.5],[31.1,8.5],[11.25,26.1],[11.25,-9.1]].map(([x,y])=>`<g stroke="#fff" stroke-width=".035" fill="none"><circle cx="${x}" cy="${-y}" r=".32"/><path d="M${x-.55} ${-y}h1.1M${x} ${-y-.55}v1.1"/></g>`).join('');
const bar=i=>[0,1,2,3,4].map(n=>rect(14.2+(n*4+i)*.62,-9.35,.56,.5,'fill="#fff"')).join('');
const txt=(x,y,s,t,o='')=>`<text x="${x}" y="${-y}" font-family="Golos Text,Arial" font-size="${s}" ${o}>${t}</text>`;
const back=(x)=>[0,1,2,3].map(i=>rect(x,9.2-i*.55,[7,6.2,6.8,4][i],.13,'fill="#000"')).join('')+rect(x,2,3.6,1.9,'fill="#000"');
const plate=(i,c)=>`${area(`fill="rgb(${c},${c},${c})"`)}${back(W+D+2.4)}${reg}${bar(i)}`;
// узор: веера
let fans='';const r=1.5;for(let j=-8;j<40;j++)for(let i=-8;i<26;i++){const cx=i*r*2+(j&1?r:0),cy=j*r*.5-7;if(cy>26)continue;const inn=(x0,x1,y0,y1)=>cx>x0&&cx<x1&&cy>y0&&cy<y1;if(inn(1.2,W-1.2,4.4,12.9)||inn(2.4,W-2.4,1.2,4.6)||inn(-D+.3,-.3,5.6,10.2)||inn(W+.3,W+D-.3,5.6,10.2)||inn(W+D+1,W+D+W-1,.2,9.6)||inn(W+D+3,2*W+D-3,H+.6,H+D-1))continue;for(const q of [1,.76,.52,.28])fans+=`<circle cx="${cx}" cy="${-cy}" r="${r*q}" fill="#000" stroke="#fff" stroke-width=".075"/>`}
const clipSheet=`<clipPath id="a"><rect x="-6.2" y="-23.5" width="35.4" height="30"/></clipPath>`;
const frame=(s,o)=>`<rect x="${.75+o}" y="${-H+.75+o}" width="${W-1.5-2*o}" height="${H-1.5-2*o}" fill="none" stroke="#fff" stroke-width="${s}"/>`;
const foil=`${frame(.09,0)}${frame(.03,.2)}${L(W/2,9.4,7.2)}${txt(W/2,3.1,.52,'TASHKENT','text-anchor="middle" letter-spacing=".34" font-weight="600" fill="#fff"')}${rect(W/2-.9,4.15,1.8,.035,'fill="#fff"')}${L(W+D+W/2,H+D/2,3.6)}${L(-D/2,8.5,3.2)}${L(W+D/2,8.5,3.2)}`;
const knock=`<rect x="1.35" y="-13.1" width="${W-2.7}" height="7.2" fill="#000"/><rect x="3" y="-4.6" width="6" height="2.1" fill="#000"/><rect x="${-D+.6}" y="-10" width="${D-1.2}" height="3" fill="#000"/><rect x="${W+.6}" y="-10" width="${D-1.2}" height="3" fill="#000"/><rect x="${W+D+3.8}" y="${-H-D/2-1.2}" width="4.4" height="2.4" fill="#000"/><rect x="${W+D+1.6}" y="-10" width="9" height="9" fill="#000"/>`;
const P={c:plate(0,250),m:plate(1,232),y:plate(2,40),k:plate(3,120),foil,emb:`${L(W/2,9.4,7.2)}${frame(.09,0)}`,uv:`${clipSheet}<g clip-path="url(#a)">${fans}</g>`};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:Math.round(SW*S),height:Math.round(SH*S)}});
for(const k in P){await p.setContent(`<body style="margin:0;background:#000"><svg style="display:block" width="${Math.round(SW*S)}" height="${Math.round(SH*S)}" viewBox="${X0} ${-Y1} ${SW} ${SH}">${P[k]}</svg>`);await p.screenshot({path:`tex_${k}.png`})}
await b.close()})()
