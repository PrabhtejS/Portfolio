/* Prabhtej Singh Sahni portfolio: shared behavior for every page.
   Each module only runs when its markup is on the page, and all motion respects reduced-motion settings. */
(function(){
  var d=document;
  var reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(id){return d.getElementById(id);}
  function each(sel,fn,ctx){Array.prototype.forEach.call((ctx||d).querySelectorAll(sel),fn);}

  /* ---- links from the old one-page layout (#lilly, #cfd, ...) now open each project's own page ---- */
  if(d.body.hasAttribute('data-home')&&location.hash){
    var h=decodeURIComponent(location.hash.slice(1));
    var MOVED={lilly:'/work/lilly',rig:'/work/lilly#rig',cfd:'/work/arterial-flow','cfd-results':'/work/arterial-flow#explore',robot:'/work/robot',knee:'/work/meniscal-root',sophomore:'/work/design-notebook'};
    var NB=['truss','box-beam','motor-mount','bracket-design','bracket-drawings','bracket-fea','gearbox','pulley','lead-screw','motor-selection'];
    var to=MOVED[h]||(NB.indexOf(h)>-1?'/work/design-notebook#'+h:'');
    if(to){location.replace(to);return;}
  }

  /* ---- figures count up, key numbers get highlighted, sections settle in as they arrive ---- */
  function fmt(v,dec,sep){
    var s=v.toFixed(dec);
    if(sep){var p=s.split('.');p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');s=p.join('.');}
    return s;
  }
  function countUp(el){
    var to=parseFloat(el.getAttribute('data-count'));
    if(isNaN(to))return;
    var dec=+(el.getAttribute('data-dec')||0), pre=el.getAttribute('data-pre')||'', suf=el.getAttribute('data-suf')||'', sep=el.hasAttribute('data-sep');
    var final=el.textContent, t0=0, dur=1300;
    el.style.minWidth=Math.ceil(el.getBoundingClientRect().width)+'px';
    function step(ts){
      if(!t0)t0=ts;
      var p=Math.min(1,(ts-t0)/dur), e=1-Math.pow(1-p,3);
      el.textContent=p<1?pre+fmt(to*e,dec,sep)+suf:final;
      if(p<1)requestAnimationFrame(step);
    }
    el.textContent=pre+fmt(0,dec,sep)+suf;
    requestAnimationFrame(step);
  }
  each('.stagger',function(g){Array.prototype.forEach.call(g.children,function(c,i){c.style.setProperty('--i',i);});});
  function arrive(el){
    if(el.classList.contains('reveal')||el.classList.contains('stagger'))el.classList.add('in');
    if(!reduce&&el.hasAttribute('data-count'))countUp(el);
    if(el.classList.contains('hl-n')||el.tagName==='MARK'){
      /* a highlighted figure that counts (itself or a number inside it) gets its band once the count is mostly done */
      var counts=el.hasAttribute('data-count')||!!el.querySelector('[data-count]');
      if(reduce)el.classList.add('lit');
      else setTimeout(function(){el.classList.add('lit');},counts?700:250);
    }
  }
  var watched=d.querySelectorAll('.reveal,.stagger,.hl-n,mark.hl,[data-count]');
  if(!('IntersectionObserver' in window)){Array.prototype.forEach.call(watched,arrive);}
  else{
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);arrive(e.target);}});
    },{rootMargin:'0px 0px -40px 0px',threshold:0});
    Array.prototype.forEach.call(watched,function(el){io.observe(el);});
    /* safety net: anything already on screen a moment after the page is visible gets shown even if no observer callback came */
    var sweep=function(){
      if(d.hidden)return;
      setTimeout(function(){
        Array.prototype.forEach.call(watched,function(el){
          var done=el.classList.contains('in')||el.classList.contains('lit')||el.style.minWidth;
          if(!done&&el.getBoundingClientRect().top<innerHeight){io.unobserve(el);arrive(el);}
        });
      },2500);
    };
    sweep(); d.addEventListener('visibilitychange',sweep);
  }

  /* ---- project rail on the home page ----
     Revolves one card every few seconds while it is on screen. Hovering or focusing a card holds it;
     using the arrows, swiping or dragging hands control to the visitor and stops the revolve. */
  var rail=d.querySelector('[data-rail]');
  if(rail){
    var cards=rail.children, N=cards.length;
    var prevB=$('railPrev'), nextB=$('railNext'), playB=$('railPlay'), thumb=$('railThumb');
    var arc=playB?playB.querySelector('.ring circle'):null;
    var DWELL=5200, playing=!reduce, hold=0, inView=!('IntersectionObserver' in window), elapsed=0, last=0, raf=0, pf=0;
    var autoScroll=false, autoT=0, drag=null, moved=false;
    function padL(){return parseFloat(getComputedStyle(rail).paddingLeft)||0;}
    function stops(){
      var p=padL(), max=rail.scrollWidth-rail.clientWidth, out=[];
      for(var i=0;i<N;i++){
        var x=Math.max(0,Math.min(max,cards[i].offsetLeft-p));
        if(!out.length||x-out[out.length-1]>4)out.push(x);
      }
      return out;
    }
    function nearest(ps){var x=rail.scrollLeft,b=0;for(var i=1;i<ps.length;i++)if(Math.abs(ps[i]-x)<Math.abs(ps[b]-x))b=i;return b;}
    function glide(x){
      autoScroll=true; clearTimeout(autoT);
      rail.scrollTo({left:x,behavior:reduce?'auto':'smooth'});
      autoT=setTimeout(function(){autoScroll=false;},900);
    }
    function step(dir){
      var ps=stops(), k=nearest(ps)+dir;
      if(k>=ps.length)k=0; if(k<0)k=ps.length-1;
      glide(ps[k]);
    }
    function paint(){
      if(!thumb)return;
      var sw=rail.scrollWidth, cw=rail.clientWidth, w=Math.min(100,Math.max(10,cw/sw*100));
      var l=sw>cw?rail.scrollLeft/(sw-cw)*(100-w):0;
      thumb.style.width=w.toFixed(2)+'%'; thumb.style.left=l.toFixed(2)+'%';
    }
    function setArc(f){if(arc)arc.style.strokeDashoffset=(100*(1-f)).toFixed(2);}
    function running(){return playing&&!hold&&inView&&!d.hidden;}
    function tick(ts){
      raf=0;
      if(!running()){last=0;return;}
      if(last)elapsed+=Math.min(100,ts-last);
      last=ts;
      if(elapsed>=DWELL){elapsed=0;step(1);}
      setArc(elapsed/DWELL);
      raf=requestAnimationFrame(tick);
    }
    function kick(){if(running()&&!raf){last=0;raf=requestAnimationFrame(tick);}}
    function setPlaying(on){
      playing=on; elapsed=0; setArc(0);
      if(playB){
        playB.setAttribute('data-state',on?'playing':'paused');
        playB.setAttribute('aria-label',on?'Pause the project carousel':'Play the project carousel');
      }
      kick();
    }
    function takeOver(){if(playing)setPlaying(false);}

    if(prevB)prevB.addEventListener('click',function(){takeOver();step(-1);});
    if(nextB)nextB.addEventListener('click',function(){takeOver();step(1);});
    if(playB)playB.addEventListener('click',function(){setPlaying(!playing);});

    rail.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')hold|=1;});
    rail.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'){hold&=~1;kick();}});
    rail.addEventListener('focusin',function(){hold|=2;});
    rail.addEventListener('focusout',function(e){if(!rail.contains(e.relatedTarget)){hold&=~2;kick();}});
    rail.addEventListener('wheel',function(e){if(Math.abs(e.deltaX)>Math.abs(e.deltaY))takeOver();},{passive:true});
    rail.addEventListener('touchstart',takeOver,{passive:true});
    rail.addEventListener('dragstart',function(e){e.preventDefault();});

    /* drag with a mouse; touch and trackpads already scroll natively */
    rail.addEventListener('pointerdown',function(e){
      if(e.pointerType!=='mouse'||e.button!==0)return;
      drag={x:e.clientX,s:rail.scrollLeft,id:e.pointerId}; moved=false;
    });
    rail.addEventListener('pointermove',function(e){
      if(!drag)return;
      var dx=e.clientX-drag.x;
      if(!moved&&Math.abs(dx)>6){
        moved=true; takeOver(); rail.classList.add('dragging');
        try{rail.setPointerCapture(drag.id);}catch(err){}
      }
      if(moved)rail.scrollLeft=drag.s-dx;
    });
    function endDrag(){
      if(!drag)return;
      drag=null;
      if(moved){rail.classList.remove('dragging');var ps=stops();glide(ps[nearest(ps)]);}
    }
    rail.addEventListener('pointerup',endDrag);
    rail.addEventListener('pointercancel',endDrag);
    rail.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false;}},true);

    rail.addEventListener('scroll',function(){if(!pf)pf=requestAnimationFrame(function(){pf=0;paint();});},{passive:true});
    window.addEventListener('resize',paint);
    d.addEventListener('visibilitychange',kick);
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(es){inView=es[es.length-1].isIntersecting;kick();},{threshold:.4}).observe(rail);
    }
    setPlaying(playing); paint();
  }

  /* ---- syringe carousel (Lilly page) ----
     Top view: the plate indexes 36 degrees at a time. Each holder's 32-tooth gear rolls on the fixed 184-tooth gear,
     so relative to the plate a syringe turns 184/32 = 5.75 times per plate revolution: one full turn for every
     360/5.75 = 62.6 degrees of plate travel. That window is centered on the camera.
     Camera view: the syringes inside or next to the window, placed by their angle from the camera axis.
     A ring under each one shows how far it has turned since it entered the window. */
  var rig=$('rig');
  if(rig){
    var disc=$('plateDisc'), hold2=$('holders'), hg=Array.prototype.slice.call(hold2.children);
    var sp=hg.map(function(x){return x.querySelector('.sp');}), nm=hg.map(function(x){return x.querySelector('.num');});
    var slots=Array.prototype.map.call(rig.querySelectorAll('.cam-view .syr'),function(g){
      return {g:g,fl:g.querySelector('.s-flange'),spot:g.querySelector('.s-spot'),ring:g.querySelector('.s-ring'),num:g.querySelector('.s-num'),k:-1};
    });
    var tg=$('rigToggle'), roC=$('roCam'), roP=$('roPlate');
    var RATIO=184/32, HALF=180/RATIO, DEG=Math.PI/180, SPAN=160/Math.sin(HALF*DEG), CIRC=2*Math.PI*9;
    var LOAD=[0,97,214,41,158,283,12,236,121,322]; /* each syringe sits at whatever angle it was loaded */
    var RDWELL=1.1, MOVE=1.5, CYCLE=RDWELL+MOVE, PERIOD=CYCLE*40;
    var t=0, rlast=null, rraf=0, rplaying=!reduce, rInView=true, prev={};
    function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;}
    function pad2(n){return (n<10?'0':'')+n;}
    function put(el,k,v){if(prev[k]!==v){prev[k]=v;el.textContent=v;}}
    function draw(){
      var n=Math.floor(t/CYCLE), ph=t-n*CYCLE, moving=ph>RDWELL;
      var A=36*(n+(moving?ease((ph-RDWELL)/MOVE):0));
      var a=A%360, s=A*RATIO, rp='rotate('+(-a).toFixed(2)+' 200 200)', vis=[];
      disc.setAttribute('transform',rp); hold2.setAttribute('transform',rp);
      for(var k=0;k<10;k++){
        var th=(s+LOAD[k])%360, phi=((36*k-a)%360+540)%360-180;
        sp[k].setAttribute('transform','rotate('+(-th).toFixed(2)+' 200 82)');
        nm[k].setAttribute('transform','rotate('+(a-36*k).toFixed(2)+' 200 124)');
        hg[k].classList.toggle('inview',Math.abs(phi)<=HALF+0.01);
        hg[k].classList.toggle('at',!moving&&k===n%10);
        if(Math.abs(phi)<45)vis.push({k:k,phi:phi,th:th});
      }
      for(var i=0;i<slots.length;i++){
        var sl=slots[i], v=vis[i];
        if(!v){sl.g.style.display='none';continue;}
        sl.g.style.display='';
        var r=v.th*DEG, c=Math.cos(r), sn=Math.sin(r);
        var x=200-SPAN*Math.sin(v.phi*DEG);
        var hw=Math.max(9.5,15*Math.abs(c)+4*Math.abs(sn));
        var p=Math.min(360,Math.max(0,(HALF-v.phi)*RATIO));
        sl.g.setAttribute('transform','translate('+x.toFixed(2)+' 0)');
        sl.fl.setAttribute('x',(-hw).toFixed(2)); sl.fl.setAttribute('width',(2*hw).toFixed(2));
        sl.spot.setAttribute('cx',(6.2*sn).toFixed(2)); sl.spot.setAttribute('rx',(0.6+2.2*Math.abs(c)).toFixed(2));
        sl.spot.style.opacity=Math.max(0,Math.min(1,c*4)).toFixed(2);
        sl.ring.setAttribute('stroke-dashoffset',(CIRC*(1-p/360)).toFixed(2));
        if(sl.k!==v.k){sl.k=v.k;sl.num.textContent=pad2(v.k+1);}
        sl.g.classList.toggle('done',p>=359.5);
      }
      put(roC,'c',moving?'Moving to '+pad2((n+1)%10+1):'Holder '+pad2(n%10+1));
      put(roP,'p',(Math.round(a)%360)+'°');
    }
    function frame(ts){
      rraf=0;
      if(rlast!==null)t=(t+Math.min(0.05,(ts-rlast)/1000))%PERIOD;
      rlast=ts; draw();
      if(rplaying&&rInView)rraf=requestAnimationFrame(frame); else rlast=null;
    }
    function rkick(){if(rplaying&&rInView&&!rraf){rlast=null;rraf=requestAnimationFrame(frame);}}
    function rlabel(){tg.textContent=rplaying?'Pause':'Play';tg.setAttribute('aria-label',(rplaying?'Pause':'Play')+' the carousel animation');}
    tg.addEventListener('click',function(){rplaying=!rplaying;rlabel();rkick();});
    if('IntersectionObserver' in window)new IntersectionObserver(function(es){rInView=es[es.length-1].isIntersecting;rkick();},{threshold:0.05}).observe(rig);
    rlabel(); draw(); rkick();
  }

  /* ---- CFD viewer (arterial flow page): pick a field and a severity ---- */
  var cv=$('cfdView');
  if(cv){
    var cimgs=cv.querySelectorAll('.stage img'), ccap=cv.querySelector('figcaption'), cstate={field:'vel',sev:'90'};
    var cshow=function(){
      Array.prototype.forEach.call(cimgs,function(im){
        var inField=im.getAttribute('data-field')===cstate.field, on=inField&&im.getAttribute('data-sev')===cstate.sev;
        im.hidden=!inField; im.classList.toggle('on',on);
        if(on){im.removeAttribute('aria-hidden');if(ccap)ccap.innerHTML=im.getAttribute('data-cap');}
        else im.setAttribute('aria-hidden','true');
      });
    };
    each('[data-axis]',function(group){
      var axis=group.getAttribute('data-axis'), tabs=group.querySelectorAll('[role="tab"]');
      Array.prototype.forEach.call(tabs,function(tb,i){
        tb.addEventListener('click',function(){
          Array.prototype.forEach.call(tabs,function(x,j){x.setAttribute('aria-selected',j===i?'true':'false');x.tabIndex=j===i?0:-1;});
          cstate[axis]=tb.getAttribute('data-val'); cshow();
        });
        tb.addEventListener('keydown',function(e){
          if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
          e.preventDefault();
          var n=tabs.length, k=(i+(e.key==='ArrowRight'?1:n-1))%n;
          tabs[k].click(); tabs[k].focus();
        });
      });
    });
  }

  /* ---- copy email ---- */
  var cb=$('copyEmail'), em=$('email');
  if(cb&&em)cb.addEventListener('click',function(){
    function selectIt(){var r=d.createRange();r.selectNodeContents(em);var s=getSelection();s.removeAllRanges();s.addRange(r);cb.textContent='Selected';}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(em.textContent).then(function(){cb.textContent='Copied';setTimeout(function(){cb.textContent='Copy';},1600);},selectIt);}else selectIt();
  });
})();
