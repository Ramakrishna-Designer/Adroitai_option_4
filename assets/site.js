(() => {
 'use strict';
 const root=document.documentElement;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=false;
 try{paused=sessionStorage.getItem('adroit-fusion-motion')==='paused'}catch{}
 function applyMotion(){root.classList.toggle('motion-paused',paused||reduced.matches);document.querySelectorAll('.motion-toggle').forEach(button=>{button.textContent=reduced.matches?'Reduced motion enabled':paused?'Resume motion':'Pause motion';button.setAttribute('aria-pressed',String(paused||reduced.matches));button.disabled=reduced.matches})}
 document.querySelectorAll('.motion-toggle').forEach(button=>button.addEventListener('click',()=>{paused=!paused;try{sessionStorage.setItem('adroit-fusion-motion',paused?'paused':'active')}catch{}applyMotion()}));
 reduced.addEventListener?.('change',applyMotion);applyMotion();
 if('IntersectionObserver'in window){
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('in-view');observer.unobserve(entry.target)}}),{threshold:.08,rootMargin:'0px 0px -25px 0px'});
  document.querySelectorAll('.reveal-text,.clip-reveal,.journey').forEach(element=>observer.observe(element));
  if(!paused&&!reduced.matches)root.classList.add('js');
  setTimeout(()=>document.querySelectorAll('.reveal-text,.clip-reveal').forEach(element=>{if(element.getBoundingClientRect().top<innerHeight)element.classList.add('in-view')}),1200);
 }
 const masthead=document.querySelector('.masthead');let scrollQueued=false;
 const updateScroll=()=>{masthead.classList.toggle('scrolled',scrollY>35);scrollQueued=false};
 addEventListener('scroll',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(updateScroll)}},{passive:true});updateScroll();

 const servicesNav=document.querySelector('.services-nav'),mega=document.getElementById('service-mega'),megaToggle=document.querySelector('.mega-toggle');
 let openTimer,closeTimer;
 const desktop=matchMedia('(min-width: 992px)');
 function setMega(open,focus=false){clearTimeout(openTimer);clearTimeout(closeTimer);if(!desktop.matches)open=false;mega.hidden=!open;megaToggle.setAttribute('aria-expanded',String(open));megaToggle.setAttribute('aria-label',open?'Close services menu':'Open services menu');if(open&&focus)mega.querySelector('a')?.focus()}
 megaToggle.addEventListener('click',()=>setMega(megaToggle.getAttribute('aria-expanded')!=='true'));
 megaToggle.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();setMega(true,true)}});
 document.addEventListener('click',event=>{if(!mega.hidden&&!servicesNav.contains(event.target)&&!mega.contains(event.target))setMega(false)});
 document.addEventListener('focusin',event=>{if(!mega.hidden&&!servicesNav.contains(event.target)&&!mega.contains(event.target))setMega(false)});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!mega.hidden){setMega(false);megaToggle.focus()}});
 const mobileToggle=document.querySelector('.mobile-toggle'),mobile=document.getElementById('mobile-menu');
 function setMobile(open){mobile.hidden=!open;mobileToggle.setAttribute('aria-expanded',String(open));mobileToggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');document.body.classList.toggle('menu-open',open);if(open){setMega(false);mobile.querySelector('a')?.focus()}}
 mobileToggle.addEventListener('click',()=>setMobile(mobile.hidden));
 mobile.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setMobile(false)));
 desktop.addEventListener?.('change',event=>{setMega(false);if(event.matches)setMobile(false)});
 document.addEventListener('keydown',event=>{
  if(mobile.hidden)return;
  if(event.key==='Escape'){setMobile(false);mobileToggle.focus();return}
  if(event.key==='Tab'){
   const items=[mobileToggle,...[...mobile.querySelectorAll('a,button,summary')].filter(el=>el.getClientRects().length>0)],first=items[0],last=items.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  }
 });

 const fine=matchMedia('(hover:hover) and (pointer:fine)');
 document.querySelectorAll('.magnetic').forEach(button=>{
  let raf=0;
  button.addEventListener('pointermove',event=>{if(!fine.matches||paused||reduced.matches)return;const r=button.getBoundingClientRect();const x=(event.clientX-r.left-r.width/2)*.08,y=(event.clientY-r.top-r.height/2)*.12;cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{button.style.transform=`translate(${x}px,${y}px)`})});
  button.addEventListener('pointerleave',()=>{cancelAnimationFrame(raf);button.style.transform=''});
 });
 document.querySelectorAll('[data-industry-step]').forEach(button=>button.addEventListener('click',()=>{const gallery=document.querySelector('.industry-gallery');const panel=gallery.querySelector('.industry-panel'),gap=parseFloat(getComputedStyle(gallery).columnGap)||0;gallery.scrollBy({left:Number(button.dataset.industryStep)*(panel?panel.getBoundingClientRect().width+gap:gallery.clientWidth*.85),behavior:paused||reduced.matches?'instant':'smooth'})}));

 const form=document.getElementById('project-form');
 if(form){
  const params=new URLSearchParams(location.search),requested=params.get('service');if([...form.elements.service.options].some(option=>option.value===requested))form.elements.service.value=requested;
  const industry=params.get('industry');if(industry)form.elements.project.value=`Industry context: ${industry}\n\n`;
  const fields=['name','email','service','project'];let currentBrief='';
  function validate(name){const field=form.elements[name];let error='';if(field.validity.valueMissing)error='Please complete this field.';else if(field.validity.typeMismatch)error='Enter a valid email address.';else if(name==='name'&&!field.value.trim())error='Enter your name.';else if(name==='project'&&field.value.trim().length<20)error='Add at least 20 characters to describe the challenge.';field.setAttribute('aria-invalid',String(Boolean(error)));document.getElementById(name+'-error').textContent=error;return !error}
  fields.forEach(name=>{form.elements[name].addEventListener('input',()=>{document.getElementById('form-result').hidden=true;if(form.elements[name].getAttribute('aria-invalid')==='true')validate(name)});form.elements[name].addEventListener('blur',()=>{if(form.elements[name].value||form.elements[name].getAttribute('aria-invalid')==='true')validate(name)})});
  form.addEventListener('submit',event=>{
   event.preventDefault();const invalid=fields.filter(name=>!validate(name));if(invalid.length){form.elements[invalid[0]].focus();return}
   const x=new FormData(form);
   currentBrief=`ADROIT AI LLC — PROJECT CONVERSATION\nEmerald Copper Fusion\n\nName: ${x.get('name').trim()}\nWork email: ${x.get('email').trim()}\nOrganization: ${x.get('organization').trim()||'Not specified'}\nArea of interest: ${x.get('service')}\n\nTHE CHALLENGE OR OPPORTUNITY\n${x.get('project').trim()}\n\nThis brief was prepared locally and has not been sent.\n\nAdroit AI LLC\n8 The Green #27586, Dover, DE 19901\n`;
   const url=URL.createObjectURL(new Blob([currentBrief],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='adroit-ai-project-conversation.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);const result=document.getElementById('form-result');result.hidden=false;result.focus();result.querySelector('.copy-feedback').textContent='';
  });
  document.querySelector('.copy-brief').addEventListener('click',async()=>{const feedback=document.querySelector('.copy-feedback');try{await navigator.clipboard.writeText(currentBrief);feedback.textContent='The brief is copied.'}catch{feedback.textContent='Clipboard access is unavailable. Use the downloaded file.'}});
 }

})();
