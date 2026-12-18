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
    var MOVED={work:'/#projects',lilly:'/work/lilly',rig:'/work/lilly#rig',cfd:'/work/arterial-flow','cfd-results':'/work/arterial-flow#explore',robot:'/work/robot',knee:'/work/meniscal-root',sophomore:'/work/design-notebook'};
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

  /* ---- Projects menu in the top bar ----
     A button that opens a short list of links. Click or tap toggles it; Escape, a click outside,
     moving focus away or picking a link closes it. */
  each('.dd',function(dd){
    var btn=dd.querySelector('.dd-btn'), menu=dd.querySelector('.dd-menu');
    if(!btn||!menu)return;
    function set(open){dd.classList.toggle('open',open);btn.setAttribute('aria-expanded',open?'true':'false');}
    btn.addEventListener('click',function(e){e.stopPropagation();set(!dd.classList.contains('open'));});
    dd.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&dd.classList.contains('open')){set(false);btn.focus();}
    });
    dd.addEventListener('focusout',function(e){if(e.relatedTarget&&!dd.contains(e.relatedTarget))set(false);});
    d.addEventListener('click',function(e){if(!dd.contains(e.target))set(false);});
    menu.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a'))set(false);});
  });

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


  /* ======== added Dec 2026 ======== */
  var fine=!!(window.matchMedia&&matchMedia('(hover: hover) and (pointer: fine)').matches);
  function mk(tag,cls,html){var e=d.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;}
  var store={get:function(k){try{return localStorage.getItem(k);}catch(e){return null;}},set:function(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){}}};

  /* ---- tab pill glide: one pill sits behind the selected tab and slides to the next one ---- */
  each('.seg[role="tablist"]',function(seg){
    seg.classList.add('glide');
    var pill=mk('span','seg-pill no-anim'); pill.setAttribute('aria-hidden','true'); seg.insertBefore(pill,seg.firstChild);
    function place(){
      var b=seg.querySelector('[aria-selected="true"]'); if(!b||!b.offsetWidth)return;
      pill.style.width=b.offsetWidth+'px'; pill.style.height=b.offsetHeight+'px';
      pill.style.transform='translate('+b.offsetLeft+'px,'+b.offsetTop+'px)';
    }
    place(); requestAnimationFrame(function(){requestAnimationFrame(function(){pill.classList.remove('no-anim');});});
    if('MutationObserver' in window)new MutationObserver(place).observe(seg,{attributes:true,subtree:true,attributeFilter:['aria-selected']});
    addEventListener('resize',place);
    if(d.fonts&&d.fonts.ready)d.fonts.ready.then(place);
  });

  /* ---- tabs that switch whole panels (arterial flow page: velocity, flow paths, wall shear) ---- */
  each('[data-tabs]',function(group){
    var wrap=$(group.getAttribute('data-tabs')); if(!wrap)return;
    var tabs=group.querySelectorAll('[role="tab"]'), cap=wrap.querySelector('figcaption'), hi=wrap.querySelector('.ck-hi');
    function pick(i){
      Array.prototype.forEach.call(tabs,function(x,j){x.setAttribute('aria-selected',j===i?'true':'false');x.tabIndex=j===i?0:-1;});
      var v=tabs[i].getAttribute('data-val');
      each('.fset',function(p){var on=p.getAttribute('data-val')===v;p.hidden=!on;if(on&&cap)cap.innerHTML=p.getAttribute('data-cap');},wrap);
      if(hi&&hi.getAttribute('data-'+v))hi.textContent=hi.getAttribute('data-'+v);
    }
    Array.prototype.forEach.call(tabs,function(tb,i){
      tb.addEventListener('click',function(){pick(i);});
      tb.addEventListener('keydown',function(e){
        if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
        e.preventDefault(); var n=tabs.length, k=(i+(e.key==='ArrowRight'?1:n-1))%n; pick(k); tabs[k].focus();
      });
    });
  });

  /* ---- magnetic buttons: a filled button leans a few pixels toward a nearby mouse pointer ---- */
  if(fine&&!reduce){
    var mags=d.querySelectorAll('.btn'), mx=-1e4, my=-1e4, mraf=0;
    function pull(){
      mraf=0;
      Array.prototype.forEach.call(mags,function(b){
        if(b.classList.contains('busy')){b.style.transform='';return;}
        var r=b.getBoundingClientRect(); if(r.bottom<0||r.top>innerHeight)return;
        var cx=r.left+r.width/2, cy=r.top+r.height/2, dx=mx-cx, dy=my-cy, rx=r.width/2+42, ry=r.height/2+34;
        var k=(dx*dx)/(rx*rx)+(dy*dy)/(ry*ry);
        if(k<1){b.classList.add('is-pulled');b.style.transform='translate('+(dx/rx*10).toFixed(1)+'px,'+(dy/ry*7).toFixed(1)+'px)';}
        else if(b.classList.contains('is-pulled')){b.classList.remove('is-pulled');b.style.transform='';}
      });
    }
    d.addEventListener('mousemove',function(e){mx=e.clientX;my=e.clientY;if(!mraf)mraf=requestAnimationFrame(pull);},{passive:true});
    d.addEventListener('mouseleave',function(){mx=my=-1e4;if(!mraf)mraf=requestAnimationFrame(pull);});
    addEventListener('scroll',function(){if(!mraf)mraf=requestAnimationFrame(pull);},{passive:true});
  }

  /* ---- download button that turns into a progress bar, then saves the file ---- */
  each('a.dl-progress',function(a){
    var label=a.querySelector('.dl-label'), sub=a.querySelector('.dl-sub'), live=mk('span','vh');
    live.setAttribute('aria-live','polite'); a.parentNode.appendChild(live);
    var orig=label.textContent, origSub=sub?sub.textContent:'';
    function reset(){a.classList.remove('busy','done');a.removeAttribute('aria-busy');a.style.removeProperty('--p');label.textContent=orig;if(sub)sub.textContent=origSub;}
    function set(p){a.style.setProperty('--p',p.toFixed(3));if(sub)sub.textContent=Math.round(p*100)+'%';}
    a.addEventListener('click',function(e){
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
      if(!window.fetch||!window.Blob||!window.URL||!URL.createObjectURL)return;
      e.preventDefault();
      if(a.classList.contains('busy'))return;
      var href=a.getAttribute('href'), name=href.split('/').pop(), total=+a.getAttribute('data-size')||0;
      a.classList.remove('done'); a.classList.add('busy'); a.setAttribute('aria-busy','true'); label.textContent='Downloading'; set(0);
      live.textContent='Downloading the poster.';
      fetch(href,{credentials:'same-origin'}).then(function(r){
        if(!r.ok)throw new Error(r.status);
        var len=+r.headers.get('Content-Length')||0, type=r.headers.get('Content-Type')||'application/octet-stream';
        if(len&&!r.headers.get('Content-Encoding'))total=len;
        if(!r.body||!r.body.getReader)return r.blob();
        var rd=r.body.getReader(), got=0, parts=[];
        return (function pump(){return rd.read().then(function(x){
          if(x.done)return new Blob(parts,{type:type});
          parts.push(x.value); got+=x.value.length; if(total)set(Math.min(.99,got/total));
          return pump();
        });})();
      }).then(function(blob){
        set(1);
        var u=URL.createObjectURL(blob), t=d.createElement('a'); t.href=u; t.download=name; t.style.display='none';
        d.body.appendChild(t); t.click(); t.remove(); setTimeout(function(){URL.revokeObjectURL(u);},5000);
        setTimeout(function(){a.classList.remove('busy');a.classList.add('done');label.textContent='Downloaded';if(sub)sub.textContent='Check your downloads';live.textContent='Poster downloaded.';},250);
        setTimeout(reset,4000);
      }).catch(function(){reset();location.href=href;});
    });
  });

  /* ---- likes: one heart per project, counted by /api/likes. The count shows a skeleton until it arrives.
     Without the API (not set up yet, or offline) the heart still remembers the like in this browser. ---- */
  var SLUGS=['lilly','arterial-flow','humidity-sensor','meniscal-root','robot','design-notebook'];
  var HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="h-fill" d="M12 20.3l-1.3-1.2C5.9 14.8 3 12.2 3 8.9 3 6.3 5 4.3 7.6 4.3c1.6 0 3.2.8 4.4 2 1.2-1.2 2.8-2 4.4-2C19 4.3 21 6.3 21 8.9c0 3.3-2.9 5.9-7.7 10.2L12 20.3z"/><path class="h-out" d="M12 20.3l-1.3-1.2C5.9 14.8 3 12.2 3 8.9 3 6.3 5 4.3 7.6 4.3c1.6 0 3.2.8 4.4 2 1.2-1.2 2.8-2 4.4-2C19 4.3 21 6.3 21 8.9c0 3.3-2.9 5.9-7.7 10.2L12 20.3z"/></svg>';
  var likes=[], likeMode='loading';
  function likeBtn(slug,title){
    var b=mk('button','like',HEART+'<span class="like-l">Like</span><span class="like-n skel" aria-hidden="true"></span>');
    b.type='button'; b.setAttribute('data-like',slug);
    var mine=store.get('liked:'+slug)==='1';
    b.setAttribute('aria-pressed',mine?'true':'false');
    b._title=title; b._n=null; label(b);
    likes.push(b); return b;
  }
  function label(b){
    var on=b.getAttribute('aria-pressed')==='true', n=b._n;
    b.querySelector('.like-l').textContent=on?'Liked':'Like';
    b.setAttribute('aria-label',(on?'Liked: ':'Like ')+b._title+(n!=null?', '+n+(n===1?' like':' likes'):''));
  }
  function showCount(b,n,anim){
    var el=b.querySelector('.like-n'); b._n=n;
    el.classList.remove('skel');
    el.textContent=n>0?String(n):'';
    if(anim&&n>0){el.classList.remove('fade-in');void el.offsetWidth;el.classList.add('fade-in');}
    label(b);
  }
  function dropCounts(){likeMode='local';likes.forEach(function(b){var el=b.querySelector('.like-n');el.classList.remove('skel');el.textContent='';b._n=null;label(b);});}
  var pm=location.pathname.match(/^\/work\/([a-z-]+?)(?:\.html)?\/?$/);
  if(pm&&SLUGS.indexOf(pm[1])>-1){
    var hero=d.querySelector('.cp-hero .wrap'), h1=d.querySelector('.cp-hero h1');
    if(hero){
      var holder=mk('div','cp-like'), after=hero.querySelector('.cp-stats')||hero.querySelector('.cp-meta');
      holder.appendChild(likeBtn(pm[1],'this project'));
      if(after&&after.parentNode===hero)hero.insertBefore(holder,after.nextSibling);else hero.appendChild(holder);
    }
  }
  each('.pcard .pc-btn',function(btn){
    var mm=(btn.getAttribute('href')||'').match(/^\/work\/([a-z-]+)/); if(!mm||SLUGS.indexOf(mm[1])<0)return;
    var card=btn.closest('.pcard'), t=card&&card.querySelector('.pc-title'), row=btn.parentNode;
    if(!row.classList.contains('pc-links')){row=mk('div','pc-links');btn.parentNode.insertBefore(row,btn);row.appendChild(btn);}
    var b=likeBtn(mm[1],t?t.textContent:mm[1]); b.classList.add('pc-like'); row.appendChild(b);
  });
  if(likes.length){
    var want=likes.map(function(b){return b.getAttribute('data-like');}).filter(function(s,i,a){return a.indexOf(s)===i;});
    var gotCounts=function(j){
      likeMode='server';
      likes.forEach(function(b){
        var s=b.getAttribute('data-like');
        if(j.liked&&s in j.liked){b.setAttribute('aria-pressed',j.liked[s]?'true':'false');store.set('liked:'+s,j.liked[s]?'1':null);}
        showCount(b,(j.counts&&j.counts[s])||0,true);
      });
    };
    var timer=setTimeout(dropCounts,6000);
    if(window.fetch)fetch('/api/likes?slugs='+want.join(','),{headers:{Accept:'application/json'}})
      .then(function(r){if(!r.ok)throw 0;return r.json();})
      .then(function(j){clearTimeout(timer);if(likeMode==='loading')gotCounts(j);})
      .catch(function(){clearTimeout(timer);dropCounts();});
    else dropCounts();
    likes.forEach(function(b){
      b.addEventListener('click',function(){
        var s=b.getAttribute('data-like'), on=b.getAttribute('aria-pressed')!=='true';
        var same=likes.filter(function(x){return x.getAttribute('data-like')===s;});
        same.forEach(function(x){x.setAttribute('aria-pressed',on?'true':'false');if(x._n!=null)x._n=Math.max(0,x._n+(on?1:-1));label(x);if(x._n!=null)showCount(x,x._n,false);});
        store.set('liked:'+s,on?'1':null);
        if(!reduce){b.classList.add('pop');setTimeout(function(){b.classList.remove('pop');},300);}
        if(likeMode!=='server')return;
        fetch('/api/likes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:s})})
          .then(function(r){if(!r.ok)throw 0;return r.json();})
          .then(function(j){same.forEach(function(x){x.setAttribute('aria-pressed',j.liked?'true':'false');showCount(x,j.count,false);});store.set('liked:'+s,j.liked?'1':null);})
          .catch(function(){});
      });
    });
  }

  /* ---- search: the magnifier opens into a field; results come from the list below ---- */
  var IDX=[
    ['About','/#about','Background, education and research','unc charlotte mechanical engineering biomedical concentration minors biology chemistry ronnie student senior'],
    ['All projects','/#projects','Six projects, from a sponsored medical device build to research and coursework','projects portfolio work'],
    ['R&D Mechanical Engineering Co-op, Merz Aesthetics','/#exp-merz','V&V protocols for Ultherapy PRIME, a verification fixture and a heat-staking study','merz aesthetics co-op internship job experience r&d verification validation v&v protocol protocols ultherapy prime heat staking ultrasonic welding thermal bonding injection molded fixture transducer astm d4332 solidworks pdm mastercontrol gd&t drawings capa quality regulatory design controls'],
    ['Mechanical Engineering Intern, Watlington Engineering','/#exp-watlington','Revit mechanical layouts for 4 renovation projects','watlington engineering internship intern job experience revit mechanical layout building renovation university mecklenburg county bom bill of materials components design review failure mode'],
    ['Research Fellow, National Science Foundation','/#experience','A custom resin printer for silicon carbide materials','nsf research fellow fellowship dlp resin printer silicon carbide uv visible projector precision'],
    ['Undergraduate Researcher, UNC Charlotte','/#experience','Direct ink writing of flexible humidity sensors, poster and paper in Polymer','undergraduate research researcher direct ink writing diw humidity sensor polymer paper poster'],
    ['Methods and skills','/#skills','Mechanical design, prototyping and verification, simulation','skills methods solidworks gd&t fixtures v&v protocols design controls iso 13485 iso 14971 ansys fluent simulation cfd fea'],
    ['Outside engineering','/#outside','Hiking, running, weightlifting and climbing','hiking shortoff linville gorge running half marathon run club strava weightlifting lifting bouldering climbing photos'],
    ['Contact','#contact','Email, LinkedIn, GitHub and Strava','contact email gmail linkedin github strava get in touch'],
    ['Syringe Inspection Carousel','/work/lilly','One motor indexes ten syringes past a camera and turns each one 360°. Senior Design for Eli Lilly','eli lilly syringe inspection carousel senior design camera vision gripper gear motor fmea iso 14971 requirements verification plan enclosure budget poster cad medical device'],
    ['Syringe Inspection Carousel: the expo poster','/work/lilly#poster','Open the Senior Design expo poster full screen, or download the PDF','poster expo pdf download full screen zoom eli lilly lilly_inspect senior design team'],
    ['Arterial Flow Study','/work/arterial-flow','Pulsing blood flow past an off-center coronary plaque in ANSYS Fluent','arterial flow cfd stenosis coronary artery blood plaque ansys fluent wall shear stress osi rrt tawss pressure drop backflow carreau yasuda non-newtonian pulsatile research bmes cmbe'],
    ['Arterial Flow Study: the poster','/work/arterial-flow#poster','Open the BMES CMBE 2027 poster full screen, or download the PDF','poster pdf download full screen zoom enlarge bmes cmbe 2027 stenosis'],
    ['Arterial Flow Study: flow fields','/work/arterial-flow#explore','Velocity, flow paths and wall shear for all four cases','velocity pathlines flow paths wall shear contours renders 0% 30% 70% 90%'],
    ['Arterial Flow Study: oscillating shear','/work/arterial-flow#osi','Where the wall shear flips direction over a beat','osi oscillatory shear index rrt residence time maps'],
    ['Arterial Flow Study: LDL at the wall','/work/arterial-flow#ldl','Where cholesterol-carrying LDL collects behind the 30, 70 and 90% plaques','ldl lipoprotein cholesterol concentration polarization mass transport scalar wall filtration'],
    ['Arterial Flow Study: checks','/work/arterial-flow#checks','Time step, mesh and Poiseuille checks, plus the model limits','verification validation mesh independence time step poiseuille gci limits'],
    ['3D-Printed Humidity Sensor','/work/humidity-sensor','Direct ink writing of a silicon carbide and iron oxide sensor ink. Poster and a co-authored paper in Polymer','humidity sensor direct ink writing diw 3d printing silicon carbide iron oxide magnetic field polymer paper poster undergraduate research'],
    ['3D-Printed Humidity Sensor: the poster','/work/humidity-sensor#poster','Open the 2025 research poster full screen, or download the PDF','poster pdf download full screen zoom humidity sensor diw research'],
    ['Meniscal Root Repair Model','/work/meniscal-root','A finite element study in Ansys of how tibial tunnel placement changes knee loading','meniscus meniscal root repair knee fea finite element ansys mechanical tibial tunnel cartilage contact pressure hoop stress biomechanics orthopedic'],
    ['Pick and Place Robotic Arm','/work/robot','A four-axis arm that sorts nine blocks by color. First place out of 180+ students','robot robotic arm pick and place arduino c++ controls wiring code color sensor joystick junior design competition first place team lead'],
    ['Design Notebook','/work/design-notebook','Nine coursework design problems, each from requirement to checked part','design notebook sophomore coursework hand calculations cad fea drawings'],
    ['Truss','/work/design-notebook#truss','Design notebook entry','truss statics'],
    ['Box beam','/work/design-notebook#box-beam','Design notebook entry','box beam bending'],
    ['Motor mount','/work/design-notebook#motor-mount','Design notebook entry','motor mount'],
    ['Bracket design, drawings and FEA','/work/design-notebook#bracket-design','Design notebook entry','bracket design drawings fea gd&t'],
    ['Gearbox','/work/design-notebook#gearbox','Design notebook entry','gearbox gears shaft'],
    ['Pulley and belt','/work/design-notebook#pulley','Design notebook entry','pulley belt free body diagram'],
    ['Lead screw stage','/work/design-notebook#lead-screw','Design notebook entry','lead screw linear stage'],
    ['Motor selection','/work/design-notebook#motor-selection','Design notebook entry','motor selection torque']
  ];
  var navList=d.querySelector('.nav-list');
  if(navList){
    var li=mk('li','srch'), sid='srchQ', rid='srchRes';
    li.innerHTML='<form class="srch-form" role="search" action="/"><label class="vh" for="'+sid+'">Search this site</label>'+
      '<div class="srch-bar"><input id="'+sid+'" class="srch-field" type="search" placeholder="Search projects, skills, experience" autocomplete="off" spellcheck="false" tabindex="-1" aria-describedby="srchHint">'+
      '<button class="srch-btn" type="button" aria-label="Search" aria-expanded="false" aria-controls="'+rid+'"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.6 12.6L17 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>'+
      '<span class="vh" id="srchHint">Results appear below as you type. Press Down to move into them.</span>'+
      '<ul class="srch-res" id="'+rid+'" hidden></ul><span class="vh" aria-live="polite" id="srchCount"></span></form>';
    navList.appendChild(li);
    var sf=li.querySelector('.srch-field'), sb=li.querySelector('.srch-btn'), sr=li.querySelector('.srch-res'), sc=li.querySelector('#srchCount');
    var esc=function(t){return t.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
    var hiTxt=function(t,toks){
      var ks=toks.filter(function(k){return k.length>1;}).map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');});
      if(!ks.length)return esc(t);
      return t.split(new RegExp('('+ks.join('|')+')','ig')).map(function(part,i){return i%2?'<mark>'+esc(part)+'</mark>':esc(part);}).join('');
    };
    var open=function(){li.classList.add('open');sb.setAttribute('aria-expanded','true');sf.tabIndex=0;setTimeout(function(){sf.focus();},reduce?0:60);};
    var close=function(focusBtn){li.classList.remove('open');sb.setAttribute('aria-expanded','false');sf.tabIndex=-1;sr.hidden=true;sf.value='';sc.textContent='';if(focusBtn)sb.focus();};
    var run=function(){
      var q=sf.value.toLowerCase().trim(); if(!q){sr.hidden=true;sc.textContent='';return;}
      var toks=q.split(/[^a-z0-9&%°.+-]+/).filter(Boolean);
      var hits=IDX.map(function(e){
        var t=e[0].toLowerCase(), hay=(t+' '+e[2]+' '+e[3]).toLowerCase(), sc2=0;
        for(var i=0;i<toks.length;i++){var k=toks[i];if(hay.indexOf(k)<0)return null;sc2+=t.indexOf(k)===0?5:t.indexOf(k)>-1?3:(' '+e[3]+' ').indexOf(' '+k)>-1?2:1;}
        return {e:e,s:sc2};
      }).filter(Boolean).sort(function(a,b){return b.s-a.s;}).slice(0,8);
      sr.innerHTML=hits.length?hits.map(function(h){return '<li><a href="'+h.e[1]+'"><span class="rt">'+hiTxt(h.e[0],toks)+'</span><span class="rd">'+hiTxt(h.e[2],toks)+'</span></a></li>';}).join(''):'<li class="none">No matches. Try a tool, a project or a skill, like “Fluent” or “V&amp;V”.</li>';
      sr.hidden=false; sc.textContent=hits.length?hits.length+(hits.length===1?' result':' results'):'No results';
    };
    sb.addEventListener('click',function(){
      if(!li.classList.contains('open')){open();return;}
      var first=sr.querySelector('a'); if(sf.value&&first){location.href=first.getAttribute('href');close();return;}
      close(true);
    });
    li.querySelector('.srch-bar').addEventListener('click',function(e){if(e.target===this){if(li.classList.contains('open'))sf.focus();else open();}});
    li.querySelector('form').addEventListener('submit',function(e){e.preventDefault();});
    sf.addEventListener('input',run);
    sf.addEventListener('keydown',function(e){
      if(e.key==='Escape'){e.preventDefault();close(true);}
      else if(e.key==='ArrowDown'){var a=sr.querySelector('a');if(a){e.preventDefault();a.focus();}}
      else if(e.key==='Enter'){var f=sr.querySelector('a');if(f){e.preventDefault();location.href=f.getAttribute('href');close();}}
    });
    sr.addEventListener('keydown',function(e){
      var links=Array.prototype.slice.call(sr.querySelectorAll('a')), i=links.indexOf(d.activeElement);
      if(e.key==='ArrowDown'&&i>-1){e.preventDefault();(links[i+1]||links[0]).focus();}
      else if(e.key==='ArrowUp'&&i>-1){e.preventDefault();if(i===0)sf.focus();else links[i-1].focus();}
      else if(e.key==='Escape'){e.preventDefault();close(true);}
    });
    sr.addEventListener('click',function(e){if(e.target.closest('a'))setTimeout(function(){close();},0);});
    d.addEventListener('click',function(e){if(li.classList.contains('open')&&!li.contains(e.target))close();});
    li.addEventListener('focusout',function(e){if(e.relatedTarget&&!li.contains(e.relatedTarget)&&!sf.value)close();});
    d.addEventListener('keydown',function(e){
      var t=e.target, typing=t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.isContentEditable);
      if(e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();open();}
    });
  }

  /* ---- full-screen image viewer: a[data-zoom] opens its href in a dialog you can zoom (wheel, pinch, double-click, buttons, keys) and drag around.
         Without JS or <dialog> the link just opens the image. ---- */
  var zLinks=d.querySelectorAll('a[data-zoom]');
  if(zLinks.length&&typeof HTMLDialogElement==='function'){
    var ico={
      out:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
      inn:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10M10 5v10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
      fit:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5v-4h4M16.5 7.5v-4h-4M3.5 12.5v4h4M16.5 12.5v4h-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      dl:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.5v9M6 9l4 4 4-4M4 16.5h12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      x:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>'
    };
    var coarse=!!(window.matchMedia&&matchMedia('(pointer: coarse)').matches);
    var zv=mk('dialog','zv');
    zv.setAttribute('aria-labelledby','zvTitle');
    zv.innerHTML='<div class="zv-stage"><img class="zv-img" alt="" draggable="false"></div>'+
      '<div class="zv-top"><p class="zv-title" id="zvTitle"></p><div class="zv-tools" role="toolbar" aria-label="Zoom">'+
      '<button type="button" class="zv-b" data-z="out" aria-label="Zoom out">'+ico.out+'</button>'+
      '<span class="zv-pct" aria-live="polite">100%</span>'+
      '<button type="button" class="zv-b" data-z="in" aria-label="Zoom in">'+ico.inn+'</button>'+
      '<button type="button" class="zv-b" data-z="fit" aria-label="Fit to screen">'+ico.fit+'</button>'+
      '<a class="zv-b zv-dl" download hidden aria-label="Download the PDF">'+ico.dl+'<span>PDF</span></a>'+
      '<button type="button" class="zv-b zv-x" data-z="close" aria-label="Close">'+ico.x+'</button></div></div>'+
      '<p class="zv-load" hidden>Loading full resolution…</p>'+
      '<p class="zv-help">'+(coarse?'Pinch to zoom, drag to move, double-tap to zoom in.':'Scroll to zoom, drag to move, double-click to zoom in. Esc closes.')+'</p>';
    d.body.appendChild(zv);
    var st=zv.querySelector('.zv-stage'), zi=zv.querySelector('.zv-img'), zt=zv.querySelector('.zv-title'), zp=zv.querySelector('.zv-pct'),
        zl=zv.querySelector('.zv-load'), zh=zv.querySelector('.zv-help'), zd=zv.querySelector('.zv-dl'),
        bOut=zv.querySelector('[data-z="out"]'), bIn=zv.querySelector('[data-z="in"]'), bFit=zv.querySelector('[data-z="fit"]');
    var W=0,H=0,nw=1,nh=1,s=1,x=0,y=0,fs=1,maxS=1,trig=null,ptrs={},np=0,pinch=null,last=null,moved=false,tap=0,tapX=0,tapY=0,lastType='mouse';
    var PAD=coarse?8:28, TOP=coarse?56:64;
    function measure(){var r=st.getBoundingClientRect();W=r.width;H=r.height;fs=Math.min((W-2*PAD)/nw,(H-TOP-PAD)/nh);maxS=Math.max(1,fs*1.01);}
    function clamp(){
      var iw=nw*s, ih=nh*s;
      x=iw<=W-2*PAD?(W-iw)/2:Math.min(PAD,Math.max(W-iw-PAD,x));
      y=ih<=H-TOP-PAD?TOP+(H-TOP-PAD-ih)/2:Math.min(TOP,Math.max(H-ih-PAD,y));
    }
    function apply(anim){
      clamp();
      zi.classList.toggle('anim',!!anim&&!reduce);
      zi.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) scale('+s.toFixed(5)+')';
      zp.textContent=Math.round(s/fs*100)+'%';
      bOut.disabled=s<=fs*1.001; bIn.disabled=s>=maxS*0.999;
      st.classList.toggle('can-pan',s>fs*1.001);
    }
    function zoomTo(ns,px,py,anim){
      ns=Math.max(fs,Math.min(maxS,ns));
      if(px==null){px=W/2;py=(H+TOP)/2;}
      x=px-(px-x)*(ns/s); y=py-(py-y)*(ns/s); s=ns; apply(anim);
    }
    function fit(anim){s=fs;apply(anim);}
    function quiet(){zh.classList.add('gone');}
    function detail(){return Math.min(maxS,Math.max(fs*3,0.5));}
    function toggleAt(px,py){quiet();if(s>fs*1.05)fit(true);else zoomTo(detail(),px,py,true);}
    function local(e){var r=st.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}

    function openZ(a){
      trig=a; nw=+a.getAttribute('data-zoom-w')||1; nh=+a.getAttribute('data-zoom-h')||1;
      var full=a.getAttribute('href'), prev=a.querySelector('img');
      zt.textContent=a.getAttribute('data-zoom-title')||'';
      var dl=a.getAttribute('data-zoom-dl'); zd.hidden=!dl; if(dl)zd.setAttribute('href',dl);
      zi.alt=prev?prev.alt:''; zi.style.width=nw+'px'; zi.style.height=nh+'px';
      zh.classList.remove('gone');
      zl.textContent='Loading full resolution…';
      var im=new Image();
      im.onload=function(){zi.src=full;zl.hidden=true;};
      im.onerror=function(){zl.hidden=false;zl.textContent='The full-size image did not load. The PDF has the full poster.';};
      im.src=full;
      if(im.complete&&im.naturalWidth){zi.src=full;zl.hidden=true;}
      else{zi.src=prev?(prev.currentSrc||prev.src):full;zl.hidden=false;}
      d.documentElement.classList.add('zv-lock');
      zv.showModal();
      measure(); fit(false);
      zv.querySelector('[data-z="close"]').focus();
    }
    zv.addEventListener('close',function(){
      d.documentElement.classList.remove('zv-lock'); ptrs={};np=0;pinch=null;
      if(trig){try{trig.focus({preventScroll:true});}catch(e){trig.focus();}}
    });
    Array.prototype.forEach.call(zLinks,function(a){
      if(coarse){var hint=a.querySelector('.zoom-hint');if(hint&&hint.lastChild&&hint.lastChild.nodeType===3)hint.lastChild.nodeValue='Tap to enlarge';
        var fg=a.closest('figure'),fc=fg&&fg.querySelector('figcaption');if(fc&&fc.firstChild&&fc.firstChild.nodeType===3)fc.firstChild.nodeValue=fc.firstChild.nodeValue.replace(/^Click/,'Tap');}
      var warm=function(){if(!a._warm){a._warm=1;var p=new Image();p.src=a.getAttribute('href');}};
      a.addEventListener('pointerenter',warm); a.addEventListener('focus',warm); a.addEventListener('touchstart',warm,{passive:true});
      a.addEventListener('click',function(e){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();openZ(a);});
    });

    zv.querySelector('.zv-tools').addEventListener('click',function(e){
      var b=e.target.closest('[data-z]'); if(!b)return; var k=b.getAttribute('data-z'); quiet();
      if(k==='close')zv.close(); else if(k==='fit')fit(true); else zoomTo(s*(k==='in'?1.6:1/1.6),null,null,true);
    });
    zv.addEventListener('keydown',function(e){
      if(e.target.closest&&e.target.closest('.zv-tools')&&(e.key==='Enter'||e.key===' '))return;
      var k=e.key, step=90;
      if(k==='+'||k==='='){zoomTo(s*1.6,null,null,true);}
      else if(k==='-'||k==='_'){zoomTo(s/1.6,null,null,true);}
      else if(k==='0'){fit(true);}
      else if(k==='ArrowLeft'){x+=step;apply(true);} else if(k==='ArrowRight'){x-=step;apply(true);}
      else if(k==='ArrowUp'){y+=step;apply(true);} else if(k==='ArrowDown'){y-=step;apply(true);}
      else return;
      e.preventDefault(); quiet();
    });
    st.addEventListener('wheel',function(e){
      e.preventDefault(); quiet(); var p=local(e), dy=e.deltaMode===1?e.deltaY*16:e.deltaY;
      zoomTo(s*Math.exp(-dy*(e.ctrlKey?0.01:0.0016)),p.x,p.y,false);
    },{passive:false});
    st.addEventListener('dblclick',function(e){if(lastType==='touch')return;var p=local(e);toggleAt(p.x,p.y);});
    st.addEventListener('pointerdown',function(e){
      lastType=e.pointerType; try{st.setPointerCapture(e.pointerId);}catch(_){}
      ptrs[e.pointerId]=local(e); np=Object.keys(ptrs).length; moved=false;
      if(np===2){var k=Object.keys(ptrs),a=ptrs[k[0]],b=ptrs[k[1]];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,s:s,mx:(a.x+b.x)/2,my:(a.y+b.y)/2,x:x,y:y};}
      else{last=ptrs[e.pointerId];st.classList.add('dragging');}
      zi.classList.remove('anim');
    });
    st.addEventListener('pointermove',function(e){
      if(!ptrs[e.pointerId])return; var p=local(e); ptrs[e.pointerId]=p;
      if(np>=2&&pinch){
        var k=Object.keys(ptrs),a=ptrs[k[0]],b=ptrs[k[1]],dd=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
        var ns=Math.max(fs,Math.min(maxS,pinch.s*dd/pinch.d)), ix=(pinch.mx-pinch.x)/pinch.s, iy=(pinch.my-pinch.y)/pinch.s;
        s=ns; x=mx-ix*ns; y=my-iy*ns; moved=true; quiet(); apply(false);
      }else if(last){
        var dx=p.x-last.x, dy=p.y-last.y; if(Math.abs(dx)+Math.abs(dy)>2){moved=true;quiet();}
        x+=dx; y+=dy; last=p; apply(false);
      }
    });
    function up(e){
      if(!ptrs[e.pointerId])return; var p=ptrs[e.pointerId]; delete ptrs[e.pointerId]; np=Object.keys(ptrs).length;
      if(np===1){var k=Object.keys(ptrs)[0];last=ptrs[k];pinch=null;return;}
      if(np===0){
        st.classList.remove('dragging'); pinch=null; last=null;
        if(e.type==='pointerup'&&e.pointerType==='touch'&&!moved){
          var now=Date.now();
          if(now-tap<320&&Math.abs(p.x-tapX)<30&&Math.abs(p.y-tapY)<30){tap=0;toggleAt(p.x,p.y);} else {tap=now;tapX=p.x;tapY=p.y;}
        }
      }
    }
    st.addEventListener('pointerup',up); st.addEventListener('pointercancel',up);
    addEventListener('resize',function(){if(!zv.open)return;var atFit=s<=fs*1.001;measure();if(atFit)s=fs;else s=Math.max(fs,Math.min(maxS,s));apply(false);});
  }

  /* ---- copy email ---- */
  var cb=$('copyEmail'), em=$('email');
  if(cb&&em)cb.addEventListener('click',function(){
    function selectIt(){var r=d.createRange();r.selectNodeContents(em);var s=getSelection();s.removeAllRanges();s.addRange(r);cb.textContent='Selected';}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(em.textContent).then(function(){cb.textContent='Copied';setTimeout(function(){cb.textContent='Copy';},1600);},selectIt);}else selectIt();
  });
})();
