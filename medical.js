(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
  const nav = document.getElementById('main-nav'), menu = document.querySelector('.menu-toggle');
  nav?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menu?.setAttribute('aria-expanded','false')}));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav?.classList.contains('open')){nav.classList.remove('open');menu?.setAttribute('aria-expanded','false');menu?.focus()}});
  const bar=document.getElementById('reading'),flows=[...document.querySelectorAll('.med-flow')];
  let frame=0;
  function paintScroll(){
    frame=0;
    const height=innerHeight,max=document.documentElement.scrollHeight-height;
    if(bar)bar.style.width=(max>0?Math.min(100,Math.max(0,scrollY/max*100)):0)+'%';
    flows.forEach(flow=>{
      const r=flow.getBoundingClientRect(), progress=reduce.matches?1:Math.max(0,Math.min(1,(height*.9-r.top)/Math.max(r.height*.95,80)));
      flow.style.setProperty('--flow-progress',progress);
      [...flow.children].forEach((stage,i)=>stage.classList.toggle('flow-lit',progress>=(i/(flow.children.length-1))*.93));
    });
  }
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(paintScroll)};
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});schedule();
  if('IntersectionObserver' in window&&!reduce.matches){
    const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});
    document.querySelectorAll('.reveal').forEach(el=>{el.classList.add('ready');observer.observe(el)});
  }
  const network=document.querySelector('.medical-network'),canvas=document.querySelector('.medical-network-canvas');
  if(!network||!canvas)return;
  const ctx=canvas.getContext('2d'),hub=network.querySelector('.medical-network-center'),nodes=[...network.querySelectorAll('.medical-node')];if(!ctx)return;
  let w=0,h=0,center,points=[],visible=true,active=-1,raf=0,paths=[];
  const colors=['#83ddf5','#e8b66e','#83ddf5'];
  const geometry=()=>{
    const rect=network.getBoundingClientRect(),ratio=Math.min(2,devicePixelRatio||1);
    w=rect.width;h=rect.height;canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    const midpoint=e=>{const b=e.getBoundingClientRect();return [b.left-rect.left+b.width/2,b.top-rect.top+b.height/2]};
    center=midpoint(hub);points=nodes.map(midpoint);
    paths=points.map((end,i)=>{const start=center,dx=end[0]-start[0],dy=end[1]-start[1];return [start,[start[0]+dx*.88,start[1]+dy*.05],[end[0],end[1]-dy*.55],end]});
    scheduleDraw();
  };
  const sample=(p,t)=>{const u=1-t;return [u*u*u*p[0][0]+3*u*u*t*p[1][0]+3*u*t*t*p[2][0]+t*t*t*p[3][0],u*u*u*p[0][1]+3*u*u*t*p[1][1]+3*u*t*t*p[2][1]+t*t*t*p[3][1]]};
  function draw(t){
    raf=0;if(!w||!h)return;
    ctx.clearRect(0,0,w,h);
    paths.forEach((p,i)=>{
      const col=colors[i],a=(active===-1||active===i);
      for(let j=-2;j<=2;j++){
        ctx.beginPath();ctx.moveTo(...p[0]);ctx.bezierCurveTo(p[1][0]+j*8,p[1][1]+j*7,p[2][0]+j*6,p[2][1]+j*8,...p[3]);
        ctx.strokeStyle=col;ctx.globalAlpha=(j===0?.57:.12)*(a?1:.38);ctx.lineWidth=j===0?1.6:1;ctx.stroke();
      }
      if(!reduce.matches)for(let j=0;j<4;j++){
        const v=(t*.00029+j*.24+i*.17)%1,point=sample(p,v);
        ctx.globalAlpha=(a?.93:.26);ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=11;ctx.beginPath();ctx.arc(point[0],point[1],j===0?2.7:1.5,0,2*Math.PI);ctx.fill();ctx.shadowBlur=0;
      }
    });
    ctx.globalAlpha=1;
    if(visible&&!reduce.matches&&!document.hidden)raf=requestAnimationFrame(draw);
  }
  function scheduleDraw(){if(!raf)raf=requestAnimationFrame(draw)}
  nodes.forEach((n,i)=>{n.addEventListener('mouseenter',()=>{active=i;scheduleDraw()});n.addEventListener('mouseleave',()=>{active=-1;scheduleDraw()});n.addEventListener('focus',()=>{active=i;scheduleDraw()});n.addEventListener('blur',()=>{active=-1;scheduleDraw()})});
  if('ResizeObserver' in window)new ResizeObserver(geometry).observe(network);else addEventListener('resize',geometry,{passive:true});
  if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)scheduleDraw()}).observe(network);
  reduce.addEventListener?.('change',()=>{scheduleDraw();schedule()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleDraw()});
  geometry();
})();
