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
  document.body.append(garland);

  const labels = {
    en:['Build a snowman','Snowman workshop','Add snow to build your snowman.','Add snow','Reset','Close','Snowballs'],
    ru:['Собрать снеговика','Мастерская снеговика','Добавляй снег, чтобы собрать снеговика.','Добавить снег','Сбросить','Закрыть','Снежки'],
    uk:['Зібрати сніговика','Майстерня сніговика','Додавай сніг, щоб зібрати сніговика.','Додати сніг','Скинути','Закрити','Сніжки']
  };
  const lang = () => labels[document.documentElement.lang] || labels.en;
  const entry = document.createElement('button'); entry.className='winter-entry'; entry.type='button';
  const dialog=document.createElement('dialog'); dialog.className='winter-dialog';
  const heading=document.createElement('h2'), hint=document.createElement('p');
  heading.id='winter-heading'; dialog.setAttribute('aria-labelledby',heading.id);
  const canvas=document.createElement('canvas'); canvas.className='winter-game'; canvas.width=600; canvas.height=360;
  const actions=document.createElement('div');actions.className='winter-actions';
  const add=document.createElement('button'),reset=document.createElement('button'),close=document.createElement('button');
  [add,reset,close].forEach(b=>b.type='button');actions.append(add,reset,close);dialog.append(heading,hint,canvas,actions);
  const mount=document.querySelector('.header-tools'); if(!mount)return;
  mount.prepend(entry);document.body.append(dialog);
  const translate=()=>{const l=lang();entry.textContent='❄ '+l[0];heading.textContent=l[1];hint.textContent=l[2]+' '+l[6]+': '+count+'/3';add.textContent=l[3];reset.textContent=l[4];close.textContent=l[5];};
  let count=0, start=0, pointer=null, frame=0;
  const c=canvas.getContext('2d'), reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function circle(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();}
  function draw(){
    if(!dialog.open)return;
    const t=performance.now(), g=c.createLinearGradient(0,0,0,360);g.addColorStop(0,'#acd9f8');g.addColorStop(1,'#f2fbff');c.fillStyle=g;c.fillRect(0,0,600,360);
    c.fillStyle='#ffffff';c.beginPath();c.ellipse(300,326,390,58,0,0,7);c.fill();
    const balls=[[300,273,63],[300,184,46],[300,118,34]];
    balls.slice(0,count).forEach(([x,y,r],i)=>{
      const bounce=reduce?0:Math.max(0,1-(t-start)/450)*Math.sin((t-start)/450*Math.PI)*10;
      y-=bounce;circle(x+3,y+3,r,'#b2d5e8');circle(x,y,r,'#ffffff');
      if(i===1){for(let k=0;k<3;k++)circle(x,y-18+k*15,4,'#345571');
        c.strokeStyle='#93613d';c.lineWidth=5;[-1,1].forEach(s=>{c.beginPath();c.moveTo(x+s*39,y);c.lineTo(x+s*81,y-22);c.stroke();});}
      if(i===2){circle(x-12,y-8,4,'#345571');circle(x+12,y-8,4,'#345571');
        c.fillStyle='#f47723';c.beginPath();c.moveTo(x,y);c.lineTo(x+29,y+7);c.lineTo(x,y+9);c.fill();
        c.fillStyle='#b33e48';c.fillRect(x-31,y-32,62,8);c.fillRect(x-23,y-55,46,25);}
    });
    if(count===3){c.fillStyle='#d7484e';c.fillRect(258,144,84,10);c.fillRect(320,151,13,25);}
    if(pointer&&!reduce) {const u=Math.min(1,(t-start)/450);if(u<1)circle(pointer.x*(1-u)+300*u,pointer.y*(1-u)+150*u-50*Math.sin(u*Math.PI),12*(1+u),'#fff');}
    if(!reduce)frame=requestAnimationFrame(draw);
  }
  function render(){cancelAnimationFrame(frame);draw();}
  function snow(x=300,y=180){if(count>=3)return;count++;pointer={x,y};start=performance.now();translate();add.disabled=count===3;render();}
  canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect();snow((e.clientX-r.left)*600/r.width,(e.clientY-r.top)*360/r.height);});
  entry.onclick=()=>{translate();dialog.showModal();render();};
  add.onclick=()=>snow();reset.onclick=()=>{count=0;add.disabled=false;translate();render();};close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);entry.focus();});
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});translate();
  if(reduce)return;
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
