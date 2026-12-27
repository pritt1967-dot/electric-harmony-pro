/**
 * Электрический разряд на загрузочной заставке.
 *
 * Скрипт встраивается в HTML рядом с заставкой и работает до загрузки
 * основного кода сайта. Логотип не меняется и не двигается: всё рисуется на
 * отдельном прозрачном холсте поверх него. Положение золотой молнии
 * определяется по пикселям самого файла логотипа, поэтому дуги начинаются
 * строго от её краёв, а свечение ложится точно на её форму.
 */
export const SPLASH_DISCHARGE_SCRIPT = `(function(){
var cv=document.getElementById('sm-splash-fx');if(!cv||!cv.getContext)return;
var mark=cv.parentElement,ctx=cv.getContext('2d');if(!mark||!ctx)return;
if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var LW=1536,LH=1024,GW=384,GH=256,K=LW/GW;
var img=new Image(),bolt=null,rf=document.createElement('canvas'),rc=rf.getContext('2d');
var edgeL=[],edgeR=[],s=0,X0=0,Y0=0,DPR=1;
function rnd(a,b){return a+Math.random()*(b-a)}
function layout(){
var r=mark.getBoundingClientRect();if(!r.width||!r.height)return false;
var dpr=Math.min(window.devicePixelRatio||1,3),f=Math.min(r.width/LW,r.height/LH);
var w=Math.round(r.width*2.2*dpr),h=Math.round(r.height*1.8*dpr);
if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;rf.width=w;rf.height=h}
DPR=dpr;X0=(r.width*0.6+(r.width-LW*f)/2)*dpr;Y0=(r.height*0.4+(r.height-LH*f)/2)*dpr;s=f*dpr;return true}
function prepare(){
var t=document.createElement('canvas');t.width=GW;t.height=GH;
var c=t.getContext('2d');if(!c)return false;c.drawImage(img,0,0,GW,GH);
var d;try{d=c.getImageData(0,0,GW,GH).data}catch(e){return false}
var m=new Uint8Array(GW*GH),x,y,i;
for(y=0;y<GH;y++)for(x=0;x<GW;x++){i=(y*GW+x)*4;
var r=d[i],g=d[i+1],b=d[i+2];
if(d[i+3]>140&&r>170&&g>110&&b<110&&r>g&&g>b+40){
var px=x*K,py=y*K;
if(py>10&&py<840&&Math.abs((px-1062)*803+(py-22)*562)/980.1<135)m[y*GW+x]=1}}
var out=c.createImageData(GW,GH),o=out.data;
for(y=1;y<GH-1;y++){var lo=-1,hi=-1,n=0;
for(x=1;x<GW-1;x++){i=y*GW+x;if(!m[i])continue;
var k=m[i-1]+m[i+1]+m[i-GW]+m[i+GW]+m[i-GW-1]+m[i-GW+1]+m[i+GW-1]+m[i+GW+1];
if(k<5)continue;
o[i*4]=255;o[i*4+1]=246;o[i*4+2]=205;o[i*4+3]=255;
if(lo<0)lo=x;hi=x;n++}
if(n>=3){edgeL.push([lo*K+2,y*K+2]);edgeR.push([hi*K+2,y*K+2])}}
if(edgeL.length<10)return false;
c.clearRect(0,0,GW,GH);c.putImageData(out,0,0);bolt=t;return true}
function jag(x0,y0,x1,y1){
var p=[[x0,y0],[x1,y1]],d=Math.sqrt((x1-x0)*(x1-x0)+(y1-y0)*(y1-y0))*0.3,k,i;
for(k=0;k<5;k++){var q=[p[0]];
for(i=1;i<p.length;i++){var a=p[i-1],b=p[i],nx=a[1]-b[1],ny=b[0]-a[0],nl=Math.sqrt(nx*nx+ny*ny)||1,off=(Math.random()-0.5)*d;
q.push([(a[0]+b[0])/2+nx/nl*off,(a[1]+b[1])/2+ny/nl*off],b)}
p=q;d*=0.55}
return p}
function grow(list,x,y,ang,len,w,depth){
var p=jag(x,y,x+Math.cos(ang)*len,y+Math.sin(ang)*len);list.push({p:p,w:w,d:depth});
if(depth>=2)return;
var n=depth===0?3+Math.floor(Math.random()*3):Math.floor(Math.random()*3),j;
for(j=0;j<n;j++){var at=rnd(0.12,0.82),idx=Math.floor(at*(p.length-1));
grow(list,p[idx][0],p[idx][1],ang+(Math.random()<0.5?-1:1)*rnd(0.35,1.1),len*rnd(0.3,0.55)*(1-at*0.45),w*0.56,depth+1)}}
function seeds(){
var out=[],side,j,n;
for(side=-1;side<=1;side+=2){n=3+Math.floor(Math.random()*3);
for(j=0;j<n;j++){var list=side<0?edgeL:edgeR,e=list[Math.floor(Math.random()*list.length)];
out.push([e[0],e[1],(side<0?Math.PI:0)+rnd(-1.05,1.05),rnd(240,560)])}}
return out}
function build(sd){var list=[],i;for(i=0;i<sd.length;i++)grow(list,sd[i][0],sd[i][1],sd[i][2],sd[i][3],1,0);return list}
function inten(t){if(t<45)return 1;if(t<85)return 0.36;if(t<125)return 0.94;return 0.94*Math.exp(-(t-125)/105)}
function glow(c,x,y,r,c0,c1){
var gx=X0+x*s,gy=Y0+y*s,gr=r*s,g=c.createRadialGradient(gx,gy,0,gx,gy,gr);
g.addColorStop(0,c0);g.addColorStop(1,c1);c.fillStyle=g;c.fillRect(gx-gr,gy-gr,gr*2,gr*2)}
var SPOTS=[[905,150,330],[775,330,400],[650,600,400],[560,745,300]];
function draw(I,arcs,sd){
var i,j,W=cv.width,H=cv.height;
ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.clearRect(0,0,W,H);
if(I<=0)return;
rc.globalCompositeOperation='source-over';rc.clearRect(0,0,W,H);
for(i=0;i<SPOTS.length;i++)glow(rc,SPOTS[i][0],SPOTS[i][1],SPOTS[i][2],'rgba(255,240,190,'+(0.62*I)+')','rgba(255,190,60,0)');
for(i=0;i<sd.length;i++)glow(rc,sd[i][0]+Math.cos(sd[i][2])*sd[i][3]*0.45,sd[i][1]+Math.sin(sd[i][2])*sd[i][3]*0.45,300,'rgba(255,236,180,'+(0.4*I)+')','rgba(255,190,60,0)');
rc.globalCompositeOperation='destination-in';rc.drawImage(img,X0,Y0,LW*s,LH*s);
ctx.globalCompositeOperation='lighter';ctx.drawImage(rf,0,0);
glow(ctx,780,420,470,'rgba(255,205,80,'+(0.26*I)+')','rgba(255,170,30,0)');
ctx.save();ctx.globalAlpha=I;ctx.shadowColor='rgba(255,196,50,1)';ctx.shadowBlur=LW*s*0.04;
ctx.drawImage(bolt,X0,Y0,LW*s,LH*s);ctx.shadowBlur=0;ctx.globalAlpha=I*0.75;ctx.drawImage(bolt,X0,Y0,LW*s,LH*s);ctx.restore();
for(i=0;i<sd.length;i++)glow(ctx,sd[i][0],sd[i][1],48,'rgba(255,255,240,'+(0.85*I)+')','rgba(255,200,60,0)');
ctx.lineJoin='round';ctx.lineCap='round';
var base=Math.max(0.55*DPR,LW*s*0.0046);
for(i=0;i<arcs.length;i++){var a=arcs[i],al=Math.pow(I,1+a.d*0.8),lw=base*a.w,p=a.p;
ctx.beginPath();ctx.moveTo(X0+p[0][0]*s,Y0+p[0][1]*s);
for(j=1;j<p.length;j++)ctx.lineTo(X0+p[j][0]*s,Y0+p[j][1]*s);
ctx.shadowColor='rgba(255,180,40,0.95)';ctx.shadowBlur=lw*7;
ctx.strokeStyle='rgba(255,170,30,'+(0.26*al)+')';ctx.lineWidth=lw*4.5;ctx.stroke();
ctx.shadowBlur=0;
ctx.strokeStyle='rgba(255,216,120,'+(0.78*al)+')';ctx.lineWidth=lw*2.1;ctx.stroke();
ctx.strokeStyle='rgba(255,255,244,'+al+')';ctx.lineWidth=lw;ctx.stroke()}}
var next=0,t0=0,sd=null,arcs=null,again=false;
function frame(now){
if(!cv.isConnected)return;
if(!sd){if(now>=next&&layout()){sd=seeds();arcs=build(sd);t0=now;again=false}else{requestAnimationFrame(frame);return}}
var t=now-t0;
if(t>=85&&!again){again=true;arcs=build(sd)}
var I=inten(t);
if(t>125&&I<0.02){draw(0,arcs,sd);sd=null;next=now+rnd(260,1150)}else draw(I,arcs,sd);
requestAnimationFrame(frame)}
img.onload=function(){if(!prepare())return;next=performance.now()+90;requestAnimationFrame(frame)};
img.src='/logo-transparent.png';
})();`;
