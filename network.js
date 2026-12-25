(() => {
  'use strict';
  const canvas = document.getElementById('network-scene');
  const stage = canvas?.parentElement;
  const ctx = canvas?.getContext('2d');
  if (!ctx || !stage) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const nodes = [];
  const layers = [3, 7, 7, 4, 1].map((count, layer) => {
    const radius = layer === 0 ? .78 : layer === 1 || layer === 2 ? 1.26 : .78;
    return Array.from({length: count}, (_, i) => {
      const angle = tau * i / count + layer * .36;
      const point = {x:(layer - 2) * 1.15, y:count === 1 ? 0 : Math.cos(angle) * radius, z:count === 1 ? 0 : Math.sin(angle) * radius, layer};
      nodes.push(point);
      return nodes.length - 1;
    });
  });
  const edges = [];
  for (let i = 0; i < layers.length - 1; i++)
    for (const a of layers[i]) for (const b of layers[i + 1]) edges.push([a,b]);
  let w=0,h=0,visible=true,raf=0,last=0,px=0,py=0,rx=0,ry=0,phase=0;
  function projection(p,yaw,pitch) {
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
    const x=p.x*ca-p.z*sa, z=p.x*sa+p.z*ca;
    const y=p.y*cb-z*sb, depth=p.y*sb+z*cb;
    const scale=6/(6+depth);
    return {x:w*.5+x*Math.min(w/6.5,h/3.8)*scale,y:h*.5-y*Math.min(w/6.5,h/3.8)*scale,z:depth,scale,layer:p.layer};
  }
  function draw(t) {
    if (!w || !h) return;
    ctx.clearRect(0,0,w,h);
    const yaw=.48+Math.sin(t*.00034)*.22+rx, pitch=.22+ry;
    const points=nodes.map(p=>projection(p,yaw,pitch));
    // Thin orbital ellipses are genuine projected 3D circles around the network's axis.
    for(let r=0;r<2;r++) {
      ctx.beginPath();
      for(let i=0;i<=64;i++){
        const a=tau*i/64;
        const q=projection({x:(r*2-1)*.68,y:Math.cos(a)*1.65,z:Math.sin(a)*1.65},yaw,pitch);
        if(i===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);
      }
      ctx.strokeStyle='rgba(141,238,193,.17)';ctx.lineWidth=.8;ctx.stroke();
    }
    // One batch for the full network; a few highlighted signals draw separately.
    ctx.beginPath(); for(const [a,b] of edges){ctx.moveTo(points[a].x,points[a].y);ctx.lineTo(points[b].x,points[b].y);}
    ctx.strokeStyle='rgba(128,206,166,.21)';ctx.lineWidth=.85;ctx.stroke();
    for(let i=0;i<layers.length-1;i++){
      const a=points[layers[i][(i*2+1)%layers[i].length]],b=points[layers[i+1][(i*2+3)%layers[i+1].length]];
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='rgba(175,255,211,.7)';ctx.lineWidth=1.4;ctx.stroke();
      const f=(t*.00038+i*.21)%1;
      const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
      ctx.beginPath();ctx.arc(x,y,2.5,0,tau);ctx.fillStyle='#e9fff3';ctx.shadowColor='#a8ffd3';ctx.shadowBlur=12;ctx.fill();ctx.shadowBlur=0;
    }
    // Draw far nodes first so depth has a tangible appearance.
    for(const p of [...points].sort((a,b)=>b.z-a.z)){
      const radius=(p.layer===4?11:5.6)*p.scale;
      const glow=ctx.createRadialGradient(p.x-radius*.2,p.y-radius*.3,radius*.1,p.x,p.y,radius);
      glow.addColorStop(0,'#f1fff5');glow.addColorStop(.32,'#aff6cd');glow.addColorStop(1,'#28794e');
      ctx.beginPath();ctx.arc(p.x,p.y,radius,0,tau);ctx.fillStyle=glow;ctx.shadowColor='#8fffc1';ctx.shadowBlur=p.layer===4?18:7;ctx.fill();ctx.shadowBlur=0;
      ctx.strokeStyle='rgba(220,255,233,.73)';ctx.lineWidth=.8;ctx.stroke();
    }
  }
  function frame(time) {
    raf=0;
    if (!visible || motion.matches || document.hidden) return;
    if(time-last>=32){
      const elapsed=last?Math.min(50,time-last):0; phase+=elapsed;last=time;
      rx+=(px-rx)*.08;ry+=(py-ry)*.08;draw(phase);
    }
    raf=requestAnimationFrame(frame);
  }
  function start(){
    if (!raf && visible&&!motion.matches&&!document.hidden) {last=0;raf=requestAnimationFrame(frame);}
  }
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;if(!w||!h)return;
    const dpr=Math.min(window.devicePixelRatio||1,1.75);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    draw(phase);stage.classList.add('is-ready');start();
  }
  stage.addEventListener('pointermove',e=>{
    if (motion.matches||e.pointerType==='touch')return;
    const box=stage.getBoundingClientRect();
    px=(e.clientX-box.left-box.width/2)/box.width*.6;py=(e.clientY-box.top-box.height/2)/box.height*.55;
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{px=0;py=0;},{passive:true});
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visible?start():stop();},{threshold:0}).observe(stage);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize,{passive:true});
  motion.addEventListener?.('change',()=>{if(motion.matches){stop();px=py=rx=ry=0;draw(0);}else start();});
  resize();
})();
