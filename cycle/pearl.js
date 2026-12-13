// Pearl on the server console. Coordinates in whole console pixels,
// origin on the desk, with separate joints for ears, head, paws and tail.
window.cycleCat = (() => {
  let c;
  const r = Math.round, sin = Math.sin, cos = Math.cos;
  const ink = '#06111d', sky = '#71f9ff', lit = '#e4ffff';
  const white = ['#3e6077','#7091ac','#a2becf','#cee1e8','#eff7f3'];
  function box(x,y,w,h,col) {
    c.fillStyle = col; c.fillRect(r(x),r(y),w,h);
  }
  function dot(x,y,col) { box(x,y,1,1,col); }
  function line(x,y,X,Y,col,size=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y))));
    for(let i=0;i<=n;i++) box(x+(X-x)*i/n,y+(Y-y)*i/n,size,size,col);
  }
  function chain(points,col,size=1) {
    for(let i=2;i<points.length;i+=2) line(points[i-2],points[i-1],points[i],points[i+1],col,size);
  }
  function panel(points,col,edge) {
    let lo=Infinity,hi=-Infinity;
    for(let i=1;i<points.length;i+=2) {lo=Math.min(lo,points[i]);hi=Math.max(hi,points[i]);}
    for(let y=Math.ceil(lo);y<hi;y++) {
      const spans=[];
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
        const a=points[i+1],b=points[j+1];
        if((a<=y&&b>y)||(b<=y&&a>y)) spans.push(r(points[i]+(points[j]-points[i])*(y-a)/(b-a)));
      }
      spans.sort((a,b)=>a-b);
      for(let i=0;i<spans.length-1;i+=2) box(spans[i],y,spans[i+1]-spans[i]+1,1,col);
    }
    if(edge) chain([...points,points[0],points[1]],edge);
  }
  function oval(x,y,w,h,col) {
    for(let i=-h;i<=h;i++){
      const a=Math.floor((w+.35)*Math.sqrt(1-(i/(h+.35))**2));
      box(x-a,y+i,2*a+1,1,col);
    }
  }
  function rect(x,y,w,h,d,col){
    for(let i=0;i<h;i++){
      const v=Math.max(0,d-1-Math.min(i,h-1-i));
      const cut=Math.round(d-Math.sqrt(d*d-v*v));
      box(x+cut,y+i,w-2*cut,1,col);
    }
  }
  function glow(x,y,w,h,col,amount){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,col+'00');
    c.globalAlpha*=amount; c.globalCompositeOperation='lighter';
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function local(x,y,f,mirror=1){
    c.save();c.translate(r(x),r(y));c.scale(mirror,1);f();c.restore();
  }
  function heart(x,y,col) {
    local(x,y,()=>{
      box(-3,-2,3,2,col);box(1,-2,3,2,col);box(-3,0,7,1,col);
      box(-2,1,5,1,col);box(-1,2,3,1,col);dot(0,3,col);dot(-2,-1,'#fff8e3');
    });
  }
  function joint(x,y,n,metal,color){
    oval(x,y,n,n,ink); oval(x,y-1,n-1,n-1,metal[2]);
    oval(x,y,n-1,n-1,metal[1]); oval(x,y,n-2,n-2,ink);
    oval(x,y,n-3,n-3,color); box(x-1,y-1,2,1,lit);
  }
  function foot(x,y,metal) {
    local(x,y,()=>{
      oval(0,0,7,4,ink); oval(0,0,6,3,metal[1]);oval(0,-1,6,3,metal[3]);
      box(-4,-3,6,1,metal[4]);
      for(const sx of [-2,2]) box(sx,0,1,3,metal[0]);
    });
  }
  function base(highlight,a){
    oval(1,0,48,5,'#020c19c9');oval(1,1,40,3,'#020811eb');
    glow(-3,1,57,8,highlight,.2+a*.13);
  }

  // Two narrow vertical marks, with the same silhouette before and after.
  function eye(x, y, blue, glass, t, age) {
    const blink = (t % 5.2 > 5.07 && age > 1.6) || (age > .15 && age < .29);
    const color = blue ? '#299cff' : '#351f1c';
    if (blink) {
      box(x-2, y, 4, 1, color);
      return;
    }
    if (blue) glow(x, y, glass ? 5 : 3, glass ? 9 : 6, '#268cff', glass ? .45 : .16);
    const half = glass ? 4 : 3;
    const width = 2;
    box(x-1, y-half+1, width, 2*half-1, color);
    c.save();
    c.globalAlpha *= .6;
    box(x-1, y-half, width, 1, color);
    box(x-1, y+half, width, 1, color);
    c.restore();
  }

  // The segmented tail loops across the paws.
  function pearl(t,a,hover,look,age){
    const w=white, rise=r(1.1*sin(t*1.8)+a*2);
    base(sky,a);
    local(11,-16-rise,()=>{
      oval(0,0,33,16,ink);oval(0,-1,32,15,w[1]);oval(-1,-3,30,14,w[2]);
      oval(-3,-5,27,12,w[3]);oval(-4,-10,19,7,w[4]);
      chain([-13,-16,-7,-18,5,-18,12,-16],lit);
      chain([9,-17,15,-14,19,-9,21,-3,21,6],w[1]);
      chain([10,-16,15,-13,18,-9,20,-4,20,5],lit);
      chain([17,-15,22,-12,26,-7,28,0,27,3],w[0]);
      chain([17,-14,21,-11,25,-7,27,0],w[4]);
      for(let i=0;i<3;i++) line(4+i*3,-13,6+i*3,-9,w[1],2);
      box(4,-6,10,1,w[2]);box(4,-5,10,1,w[4]);
      oval(13,3,8,8,w[3]);joint(13,3,7,w,sky);
      glow(13,3,11,11,sky,.19);
      box(10,3,7,1,'#388599');box(12,2,3,1,lit);
    });
    // Dark core is continuous under individual ceramic vertebrae.
    const tail=[];
    for(let j=0;j<9;j++) {
      const u=j/8,phase=-.66+u*2.1;
      const x=12+29*cos(phase)-u*u*12;
      const y=-12+10*sin(phase)-u**4*(1+2*sin(t*2.3)+a*7);
      tail.push([r(x),r(y)]);
    }
    for(const [x,y] of tail)oval(x,y,6,5,ink);
    tail.forEach(([x,y],i)=>{
      oval(x,y,5,4,w[0]);oval(x,y-1,5,4,w[2]);oval(x+1,y-2,4,2,w[3]);
      if(i===8){oval(x-2,y-1,5,4,w[4]);box(x-4,y-1,3,1,sky);}
      else if(i>=4) box(x+2,y-2,1,3,w[4]);
    });
    for(const x of [-33,-8]) local(x,-4,()=>{
      panel([-4,0,-4,-14,5,-16,6,-2,4,1],w[0],ink);
      box(-3,-12,6,10,'#2d475b');
      for(let j=0;j<3;j++)box(-3,-11+j*3,7,1,w[1]);
      box(-4,-4,9,3,w[2]);box(-3,-4,6,1,w[4]);box(1,-3,3,1,sky);
      foot(0,2,w);
    });
    const lift=r(8*a+hover*3+.55*sin(1.8*t));
    local(-20+look,-16-lift,()=>{
      for(const side of [-1,1]) local(0,0,()=>{
        const twitch=r((a+hover)*2+sin(t*2+side)*.65);
        const ex=20-twitch;
        panel([6,-12,ex-2,-24-twitch,ex+1,-24-twitch,21,-9,18,-3],ink,ink);
        panel([7,-12,ex-2,-23-twitch,ex,-23-twitch,20,-9,18,-4],w[3],w[0]);
        panel([11,-12,ex-2,-20-twitch,18,-8],w[0],w[1]);
        panel([13,-12,ex-3,-18-twitch,17,-10],'#54ced7');
        line(9,-13,ex-2,-22-twitch,lit);
      },side);
      rect(-22,-15,45,30,14,ink);rect(-21,-15,43,29,13,w[1]);
      rect(-21,-15,42,27,13,w[3]);rect(-17,-15,34,11,8,w[4]);
      box(-8,-15,16,1,lit);
      for(const side of [-1,1]) {
        joint(20*side,1,5,w,sky);
        line(8*side,-13,12*side,-10,w[1]);
        box(side*15-2,10,5,1,w[0]);
      }
      box(-3,-13,7,2,w[2]);box(-2,-13,5,1,w[0]);box(-1,-13,3,1,sky);
      rect(-19,-10,39,22,11,w[0]);rect(-18,-10,37,21,10,'#162d42');
      rect(-17,-9,35,19,9,'#071527');rect(-14,-8,29,6,5,'#10273c');
      chain([-14,-4,-10,-7,2,-7],'#365570');box(-9,-6,3,1,'#577590');
      for (const side of [-1,1]) {
        eye(8*side+look, 0, true, true, t, age);
        if (a>.1) box(side*12-2,5,4,1,'#fc998c');
      }
      if(age>.09&&age<.62){oval(0,6,2,2,'#ff9b98');box(-1,5,3,1,ink);}
      else chain([-3,4,-2,5,0,4,2,5,3,4],sky);
      for(const side of [-1,1]) for(let i=0;i<2;i++) line(16*side,4+2*i,25*side,2+6*i,'#a1d4df');
    });
  }


  function tabbyEyes(ctx, x, y, t, age, returned) {
    c=ctx;
    for (const dx of [-8,4]) eye(x+dx, y, returned, false, t, age);
  }

  function draw(ctx, x, y, t, age, hover, look, opacity, reduced) {
    c=ctx;
    c.save();
    c.translate(x,y);
    c.globalAlpha*=opacity;
    const a=Math.max(0, Math.min(1, age/.16, (1.48-age)/.43));
    pearl(t,a,hover,look,age);
    if (a>0) {
      const lift=reduced ? 3 : r(age*11);
      c.globalAlpha*=a;
      glow(13,-43-lift,11,10,'#ff867c',.45);
      heart(13,-43-lift,'#ff867c');
      if (age>.35 && !reduced) {
        box(19,-39-lift,3,1,'#ff867c');
        box(20,-40-lift,1,3,'#ff867c');
        dot(8,-47-lift,lit);
      }
    }
    c.restore();
  }
  return {draw, tabbyEyes};
})();
