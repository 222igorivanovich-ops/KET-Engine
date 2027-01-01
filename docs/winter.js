(async () => {
  let config = 'auto';
  try { const r = await fetch('./season.json', { cache:'no-cache' }); if (r.ok) config = (await r.json()).season; } catch (_) {}
  const override = new URLSearchParams(location.search).get('season');
  const mode = ['normal','winter','auto'].includes(override) ? override : config;
  const now = new Date(), m = now.getMonth(), day = now.getDate();
  if (mode !== 'winter' && !(mode === 'auto' && ((m === 11 && day >= 15) || (m === 0 && day <= 15)))) return;
  document.documentElement.classList.add('winter');
  const garland = document.createElementNS('http://www.w3.org/2000/svg','svg');
  garland.classList.add('winter-garland');
  garland.setAttribute('viewBox','0 0 1200 68');
  garland.setAttribute('preserveAspectRatio','none');
  garland.setAttribute('aria-hidden','true');
  const ns='http://www.w3.org/2000/svg';
  const cable=document.createElementNS(ns,'path');
  cable.setAttribute('d','M0 8 Q100 64 200 8 Q300 64 400 8 Q500 64 600 8 Q700 64 800 8 Q900 64 1000 8 Q1100 64 1200 8');
  cable.setAttribute('fill','none'); cable.setAttribute('stroke','#416859'); cable.setAttribute('stroke-width','2');
  garland.append(cable);
  const colors=['#ffb34d','#ff6578','#65d9ff','#92e8a2','#bd9aff'];
  for(let i=0;i<48;i++){
    const x=12+i*25, u=(x%200)/200, y=8+112*u*(1-u);
    const bulb=document.createElementNS(ns,'ellipse');
    bulb.setAttribute('cx',x);bulb.setAttribute('cy',y+7);
    bulb.setAttribute('rx','4');bulb.setAttribute('ry','6');
    bulb.setAttribute('fill',colors[i%colors.length]);
    bulb.style.color=colors[i%colors.length];bulb.style.animationDelay=(-i*.19)+'s';
    garland.append(bulb);
  }
  document.querySelector('.site-header').append(garland);
  const footer=document.querySelector('.site-footer');
  const garden=document.createElement('div');garden.className='snow-garden wrap';
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=230;
  canvas.tabIndex=0;canvas.setAttribute('role','slider');canvas.setAttribute('aria-valuemin','0');canvas.setAttribute('aria-valuemax','100');
  garden.append(canvas);footer.querySelector('.footer-main').after(garden);
  const c=canvas.getContext('2d'), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let progress=0, dragging=false, x=90, lastX=90;
  function label(){
    const lang=document.documentElement.lang;
    const text=lang==='ru'?'Прокати снежок мышью →':lang==='uk'?'Прокоти сніжку мишею →':'Roll the snowball →';
    canvas.setAttribute('aria-label',text);canvas.setAttribute('aria-valuenow',Math.round(progress*100));return text;
  }
  function ball(x,y,r){
    const g=c.createRadialGradient(x-r*.35,y-r*.45,r*.08,x,y,r);
    g.addColorStop(0,'#ffffff');g.addColorStop(.7,'#f5fbff');g.addColorStop(1,'#b4d6e9');
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill();}
  function line(x,y,X,Y,color,width){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
  function snowman(x,y){
    ball(x,y-49,49);ball(x,y-119,35);ball(x,y-171,26);
    dot(x-9,y-177,3,'#263f53');dot(x+9,y-177,3,'#263f53');
    c.fillStyle='#f47723';c.beginPath();c.moveTo(x,y-169);c.lineTo(x+21,y-164);c.lineTo(x,y-163);c.fill();
    c.fillStyle='#bd4450';c.fillRect(x-29,y-153,58,8);c.fillRect(x+13,y-148,10,23);
    c.fillStyle='#36546a';c.fillRect(x-24,y-199,48,6);c.fillRect(x-17,y-217,34,21);
    for(let i=0;i<3;i++)dot(x,y-134+i*13,3,'#36546a');
    line(x-29,y-119,x-66,y-140,'#95623e',4);line(x+29,y-119,x+66,y-142,'#95623e',4);
  }
  function draw(){
    c.clearRect(0,0,900,230);
    const sky=c.createLinearGradient(0,0,0,230);sky.addColorStop(0,'#bde4f7');sky.addColorStop(1,'#eaf7ff');
    c.fillStyle=sky;c.fillRect(0,0,900,230);
    c.fillStyle='#f8fdff';c.beginPath();c.ellipse(450,230,650,65,0,0,7);c.fill();
    c.fillStyle='#28516c';c.font='600 18px system-ui';c.fillText(label(),24,32);
    if(progress>=1){snowman(770,207);return;}
    const r=12+progress*37, bx=90+progress*630, by=199-r;
    c.fillStyle='#b4d6e9';c.beginPath();c.ellipse(bx,203,r*.9,5,0,0,7);c.fill();
    ball(bx,by,r);
    if(progress>0){
      for(let k=0;k<12;k++)dot(90+(bx-90)*k/12,205+(k%3)*2,2,'#c5e1f0');
    }
    c.fillStyle='#ffffff99';c.beginPath();c.arc(770,158,48,0,7);c.fill();
  }
  function update(v){progress=Math.max(0,Math.min(1,v));draw();}
  function point(e){const r=canvas.getBoundingClientRect();return (e.clientX-r.left)*900/r.width;}
  canvas.addEventListener('pointerdown',e=>{
    if(progress===1)update(0);
    dragging=true;lastX=point(e);canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!dragging)return;
    x=point(e);update(progress+Math.max(0,x-lastX)/630);lastX=x;
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>canvas.addEventListener(type,()=>{dragging=false;}));
  canvas.addEventListener('keydown',e=>{
    if(['ArrowRight','ArrowLeft','Home','End','Enter',' '].includes(e.key)){
      e.preventDefault();update(e.key==='Home'?0:e.key==='End'?1:e.key==='ArrowLeft'?progress-.1:progress+.1);
    }
  });
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  draw();
  if(reduced)return;
  const snowLayer=document.createElement('canvas');snowLayer.id='winter-snow';snowLayer.setAttribute('aria-hidden','true');document.body.append(snowLayer);
  const ctx=snowLayer.getContext('2d');let w,h;
  function resize(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,2);snowLayer.width=w*d;snowLayer.height=h*d;ctx.setTransform(d,0,0,d,0,0);}
  resize();addEventListener('resize',resize);
  const flakes=Array.from({length:65},()=>({x:Math.random()*w,y:Math.random()*h,r:1+Math.random()*2,v:12+Math.random()*22}));
  let last=0;function fall(ts){const dt=Math.min(.05,(ts-last)/1000||0);last=ts;ctx.clearRect(0,0,w,h);
    for(const f of flakes){f.y+=f.v*dt;f.x+=Math.sin(ts/1800+f.y/90)*dt*12;if(f.y>h+4){f.y=-4;f.x=Math.random()*w;}ctx.fillStyle='#b4def5bb';ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,7);ctx.fill();}
    if(!document.hidden)requestAnimationFrame(fall);
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=0;requestAnimationFrame(fall);}});requestAnimationFrame(fall);
})();
