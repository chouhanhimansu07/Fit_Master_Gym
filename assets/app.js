document.querySelectorAll('form[data-loading]').forEach(form=>form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!form.reportValidity())return;
  const overlay=document.querySelector('.loading-overlay');
  const status=form.querySelector('.form-loading');
  const button=form.querySelector('button[type="submit"]')||form.querySelector('button:not([type])');
  const restoreForm=()=>{
    if(overlay)overlay.classList.remove('show');
    if(status)status.classList.remove('show');
    if(button){button.disabled=false;button.textContent=button.dataset.label||'Submit'}
  };
  if(status)status.classList.add('show');
  if(overlay)overlay.classList.add('show');
  if(button){button.disabled=true;button.dataset.label=button.textContent;button.textContent='Sending…'}
  const started=Date.now();
  try{
    const response=await fetch(form.getAttribute('action')||location.href,{method:'POST',body:new FormData(form),credentials:'same-origin',redirect:'follow'});
    const responseHtml=await response.text();
    const isPublicEnquiry=form.querySelector('input[name="action"][value="query"]');
    if(isPublicEnquiry){
      const feedback=new DOMParser().parseFromString(responseHtml,'text/html').querySelector('.toast');
      if(feedback){
        restoreForm();
        const isError=feedback.classList.contains('error');
        if(!isError)form.reset();
        toast(feedback.textContent,isError?'error':'success',5000);
        return;
      }
      if(!response.ok)throw new Error('Your enquiry could not be sent. Please try again.');
    }
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,650-(Date.now()-started))));
    location.assign(response.url);
  }catch(error){
    restoreForm();
    toast(error instanceof Error?error.message:'Could not reach the server. Please try again.','error');
  }
}));
function copyText(text){if(navigator.clipboard){navigator.clipboard.writeText(text).then(()=>toast('Copied to clipboard'));}else{const x=document.createElement('textarea');x.value=text;document.body.append(x);x.select();document.execCommand('copy');x.remove();toast('Copied to clipboard')}}
function toast(message,kind='success',duration=2200){const t=document.createElement('div');t.className='toast'+(kind==='error'?' error':'');t.setAttribute('role',kind==='error'?'alert':'status');t.setAttribute('aria-live',kind==='error'?'assertive':'polite');t.textContent=message;document.body.append(t);setTimeout(()=>t.remove(),duration)}
function filterRows(input){const table=document.getElementById('members');if(!table)return;const q=input.value.toLowerCase();table.querySelectorAll('tbody tr').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(q))}
document.querySelectorAll('.toast').forEach(t=>setTimeout(()=>t.remove(),5000));
document.querySelectorAll('input[type="tel"],input[name="phone"]').forEach(input=>{
  input.maxLength=10;
  input.inputMode='numeric';
  input.pattern='[6-9][0-9]{9}';
  input.addEventListener('input',()=>{input.value=input.value.replace(/[^0-9]/g,'').slice(0,10)});
  input.addEventListener('paste',event=>{
    event.preventDefault();
    const text=(event.clipboardData?.getData('text')||'').replace(/[^0-9]/g,'').slice(0,10);
    input.value=text;
  });
});
document.querySelectorAll('[data-auto-amount-member]').forEach(select=>select.addEventListener('change',()=>{const field=select.form?.querySelector('[data-auto-amount]');const amount=Number(select.selectedOptions[0]?.dataset.amount||0);if(field)field.value=amount>0?amount.toFixed(2):''}));

document.addEventListener('click',event=>{
  const button=event.target.closest('.modal-close-form button');
  if(button){const dialog=button.closest('dialog');if(dialog){event.preventDefault();if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')}return}
  const dismiss=event.target.closest('button[data-dismiss-card],button.close');
  if(dismiss){
    const dialog=dismiss.closest('dialog');
    if(dialog){event.preventDefault();if(dialog.close)dialog.close();else dialog.removeAttribute('open');return}
    if(dismiss.hasAttribute('data-dismiss-card')){
      const card=dismiss.closest('[data-closable-card],.modal-note,.notification-card,.panel,.feature,.product-card,.order-card');
      if(card){event.preventDefault();card.remove()}
    }
  }
},true);

document.addEventListener('click',event=>{
  const openButton=event.target.closest('[data-open-modal]');
  if(openButton){event.preventDefault();const welcome=openButton.closest('dialog.welcome-modal');if(welcome?.close)welcome.close();else welcome?.removeAttribute('open');const modal=document.getElementById(openButton.dataset.openModal);if(modal?.showModal)modal.showModal();else if(modal){modal.setAttribute('open','');modal.classList.add('modal-open')}return}
  const closeButton=event.target.closest('[data-close-modal]');
  if(closeButton){event.preventDefault();const modal=document.getElementById(closeButton.dataset.closeModal);if(modal?.close)modal.close();else if(modal){modal.removeAttribute('open');modal.classList.remove('modal-open')}}
});
document.querySelectorAll('dialog.member-modal').forEach(dialog=>{
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{dialog.querySelectorAll('form:not(.modal-close-form)').forEach(form=>form.reset());const profile=dialog.querySelector('[data-profile-form]');if(profile){profile.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(field=>field.disabled=true);profile.querySelector('[data-profile-edit]')?.removeAttribute('hidden');profile.querySelector('.profile-edit-actions')?.setAttribute('hidden','')}});
});
document.querySelectorAll('dialog.welcome-modal[open]').forEach(dialog=>{
  dialog.removeAttribute('open');
  if(typeof dialog.showModal==='function')dialog.showModal();
  else dialog.setAttribute('open','');
});
document.querySelectorAll('[data-plan-card]').forEach(card=>{const edit=card.querySelector('[data-edit]'),form=card.querySelector('[data-editor]'),cancel=card.querySelector('[data-cancel]'),status=card.querySelector('.save-status');edit?.addEventListener('click',()=>{form.hidden=false;edit.hidden=true;form.querySelector('input,textarea,select')?.focus()});cancel?.addEventListener('click',()=>{form.reset();form.hidden=true;edit.hidden=false;status.textContent=''});form?.addEventListener('submit',async event=>{event.preventDefault();const save=form.querySelector('[type=submit]');save.disabled=true;status.textContent='Saving…';const data=new FormData(form);data.set('action',card.dataset.kind==='workout'?'save-workout':'save-meal');data.set(card.dataset.kind==='workout'?'day':'slot',card.dataset.key);try{const response=await fetch(location.href,{method:'POST',body:data,credentials:'same-origin',headers:{'X-Requested-With':'fetch'}});const result=await response.json();if(!response.ok||!result.ok)throw new Error(result.message||'Could not save changes.');const display=card.querySelector('[data-display]'),heading=card.querySelector('[data-display-title]');if(card.dataset.kind==='workout'){heading.textContent=result.title||'Workout';display.textContent=result.details||'No workout added yet.';const metrics=card.querySelector('[data-workout-metrics]');metrics.querySelector('[data-sets]').textContent=result.sets;metrics.querySelector('[data-reps]').textContent=result.reps;metrics.querySelector('[data-rest]').textContent=result.rest}else{heading.textContent=result.meal_name||'Add meal';display.textContent=result.details||'Add food and notes to your routine.';card.querySelector('.meal-time-chip').textContent=result.timing||'Add a meal time'}display.style.whiteSpace='pre-line';status.textContent='Saved successfully';setTimeout(()=>{form.hidden=true;edit.hidden=false;status.textContent=''},1100)}catch(error){status.textContent=error.message||'Could not save. Try again.'}finally{save.disabled=false}})});
document.querySelectorAll('input[type="password"]').forEach(input=>{if(input.dataset.visibilityReady)return;input.dataset.visibilityReady='1';const wrap=document.createElement('span');wrap.className='password-wrap';input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);const toggle=document.createElement('button');toggle.type='button';toggle.className='password-toggle';toggle.setAttribute('aria-label','Show password');toggle.setAttribute('aria-pressed','false');const eyeOpen='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';const eyeClosed='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.6 15.6 0 0 1-3.2 4.1M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1 0 2-.2 2.9-.5"/></svg>';toggle.innerHTML=eyeClosed;wrap.appendChild(toggle);toggle.addEventListener('click',()=>{const visible=input.type==='password';input.type=visible?'text':'password';toggle.setAttribute('aria-label',visible?'Hide password':'Show password');toggle.setAttribute('aria-pressed',String(visible));toggle.innerHTML=visible?eyeOpen:eyeClosed;input.focus()})});

document.querySelectorAll('input[data-image-preview]').forEach(input=>input.addEventListener('change',()=>{
  const preview=input.form?.querySelector('.upload-preview');
  if(!preview)return;
  if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
  const file=input.files&&input.files[0];
  if(!file){preview.hidden=true;preview.removeAttribute('src');return}
  const objectUrl=URL.createObjectURL(file);
  preview.dataset.objectUrl=objectUrl;
  preview.src=objectUrl;
  preview.hidden=false;
}));

document.querySelectorAll('form[data-product-crop-form]').forEach(form=>{
  const input=form.querySelector('[data-product-crop-input]');
  const editor=form.querySelector('[data-product-crop]');
  const frame=form.querySelector('[data-product-crop-frame]');
  const image=form.querySelector('[data-product-crop-image]');
  const zoomControl=form.querySelector('[data-product-crop-zoom]');
  const resetButton=form.querySelector('[data-product-crop-reset]');
  const status=form.querySelector('[data-product-crop-status]');
  if(!input||!editor||!frame||!image||!zoomControl||!resetButton||!status)return;

  const state={naturalWidth:0,naturalHeight:0,frameWidth:0,frameHeight:0,drawWidth:0,drawHeight:0,x:0,y:0,zoom:1,loaded:false,processing:false,drag:null};
  let objectUrl='';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const render=(preserveFocus=true)=>{
    const width=frame.clientWidth,height=frame.clientHeight;
    if(!state.loaded||!width||!height)return;
    const focusX=state.drawWidth?(state.frameWidth/2-state.x)/state.drawWidth:.5;
    const focusY=state.drawHeight?(state.frameHeight/2-state.y)/state.drawHeight:.5;
    const scale=Math.max(width/state.naturalWidth,height/state.naturalHeight)*state.zoom;
    state.drawWidth=state.naturalWidth*scale;
    state.drawHeight=state.naturalHeight*scale;
    state.x=preserveFocus?width/2-focusX*state.drawWidth:state.x;
    state.y=preserveFocus?height/2-focusY*state.drawHeight:state.y;
    state.x=clamp(state.x,width-state.drawWidth,0);
    state.y=clamp(state.y,height-state.drawHeight,0);
    state.frameWidth=width;
    state.frameHeight=height;
    image.style.width=`${state.drawWidth}px`;
    image.style.height=`${state.drawHeight}px`;
    image.style.left=`${state.x}px`;
    image.style.top=`${state.y}px`;
  };
  const centerCrop=()=>{
    state.x=0;
    state.y=0;
    state.drawWidth=0;
    state.drawHeight=0;
    state.zoom=1;
    zoomControl.value='1';
    render();
  };
  input.addEventListener('change',()=>{
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    const file=input.files&&input.files[0];
    state.loaded=false;
    state.naturalWidth=0;
    state.naturalHeight=0;
    zoomControl.disabled=true;
    resetButton.disabled=true;
    if(!file){editor.hidden=true;return}
    editor.hidden=false;
    status.textContent='Loading image for cropping…';
    objectUrl=URL.createObjectURL(file);
    image.onload=()=>{
      state.naturalWidth=image.naturalWidth;
      state.naturalHeight=image.naturalHeight;
      state.loaded=state.naturalWidth>0&&state.naturalHeight>0;
      if(!state.loaded){status.textContent='This image could not be cropped. Choose another image.';return}
      centerCrop();
      zoomControl.disabled=false;
      resetButton.disabled=false;
      status.textContent='Drag the image to adjust the crop, use the zoom slider, or press arrow keys.';
    };
    image.onerror=()=>{state.loaded=false;status.textContent='This image could not be opened. Choose a JPG, PNG, or WebP image.'};
    image.src=objectUrl;
  });
  form.addEventListener('reset',()=>{
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    objectUrl='';
    state.loaded=false;
    state.naturalWidth=0;
    state.naturalHeight=0;
    editor.hidden=true;
    zoomControl.disabled=true;
    resetButton.disabled=true;
    zoomControl.value='1';
    image.removeAttribute('src');
    status.textContent='Select an image to crop it.';
  });
  zoomControl.addEventListener('input',()=>{
    state.zoom=Number(zoomControl.value);
    render();
  });
  resetButton.addEventListener('click',centerCrop);
  frame.addEventListener('pointerdown',event=>{
    if(!state.loaded)return;
    event.preventDefault();
    state.drag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:state.x,y:state.y};
    frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointermove',event=>{
    if(!state.drag||state.drag.pointerId!==event.pointerId)return;
    state.x=state.drag.x+event.clientX-state.drag.startX;
    state.y=state.drag.y+event.clientY-state.drag.startY;
    render(false);
  });
  const endDrag=event=>{
    if(state.drag&&state.drag.pointerId===event.pointerId)state.drag=null;
  };
  frame.addEventListener('pointerup',endDrag);
  frame.addEventListener('pointercancel',endDrag);
  frame.addEventListener('keydown',event=>{
    if(!state.loaded||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const delta=event.shiftKey?1:10;
    if(event.key==='ArrowLeft')state.x+=delta;
    if(event.key==='ArrowRight')state.x-=delta;
    if(event.key==='ArrowUp')state.y+=delta;
    if(event.key==='ArrowDown')state.y-=delta;
    render(false);
  });
  if('ResizeObserver'in window)new ResizeObserver(()=>render()).observe(frame);
  else window.addEventListener('resize',()=>render());

  form.addEventListener('submit',async event=>{
    if(form.dataset.productCropReady==='true'){delete form.dataset.productCropReady;return}
    if(state.processing){event.preventDefault();return}
    const file=input.files&&input.files[0];
    if(!file)return;
    event.preventDefault();
    if(!state.loaded){status.textContent='Wait for the selected image to finish loading before saving.';return}
    state.processing=true;
    const submitter=event.submitter;
    if(submitter)submitter.disabled=true;
    status.textContent='Preparing cropped image…';
    try{
      const frameWidth=frame.clientWidth,frameHeight=frame.clientHeight;
      const scale=state.drawWidth/state.naturalWidth;
      const sourceWidth=frameWidth/scale,sourceHeight=frameHeight/scale;
      const sourceX=clamp(-state.x/scale,0,state.naturalWidth-sourceWidth);
      const sourceY=clamp(-state.y/scale,0,state.naturalHeight-sourceHeight);
      const canvas=document.createElement('canvas');
      canvas.width=1280;
      canvas.height=800;
      const context=canvas.getContext('2d');
      if(!context)throw new Error('Image cropping is unavailable in this browser.');
      context.fillStyle='#DCE7DD';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,sourceX,sourceY,sourceWidth,sourceHeight,0,0,canvas.width,canvas.height);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('The cropped image could not be created.')),'image/jpeg',.9));
      const croppedFile=new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:Date.now()});
      const transfer=new DataTransfer();
      transfer.items.add(croppedFile);
      input.files=transfer.files;
      form.dataset.productCropReady='true';
      state.processing=false;
      if(submitter)submitter.disabled=false;
      if(submitter)form.requestSubmit(submitter);
      else form.requestSubmit();
    }catch(error){
      state.processing=false;
      if(submitter)submitter.disabled=false;
      status.textContent=error instanceof Error?error.message:'The cropped image could not be prepared.';
    }
  });
});

const hamburger=document.querySelector('.hamburger'),nav=document.querySelector('.nav');
const setDropdownOpen=(item,open)=>{
  item.classList.toggle('open',open);
  const toggle=item.querySelector('.nav-dropdown-toggle');
  toggle?.setAttribute('aria-expanded',String(open));
  if(toggle?.hasAttribute('data-notification-toggle')){
    const bell=toggle.querySelector('[data-notification-bell]');
    const close=toggle.querySelector('[data-notification-close]');
    const count=Number(toggle.dataset.unreadCount||0);
    const badge=toggle.querySelector('.admin-notification-count');
    if(bell)bell.hidden=open;
    if(close)close.hidden=!open;
    if(badge)badge.hidden=open;
    toggle.setAttribute('aria-label',open?'Close notifications':`Notifications${count?` (${count} unread)`:''}`);
    toggle.title=open?'Close notifications':'Notifications';
  }else if(toggle?.hasAttribute('data-settings-toggle')){
    const gear=toggle.querySelector('[data-settings-gear]');
    const close=toggle.querySelector('[data-settings-close]');
    if(gear)gear.hidden=open;
    if(close)close.hidden=!open;
    toggle.setAttribute('aria-label',open?'Close settings':'Settings');
    toggle.title=open?'Close settings':'Settings';
  }
};
const closeDropdowns=(except=null)=>document.querySelectorAll('.nav-dropdown.open').forEach(item=>{if(item!==except)setDropdownOpen(item,false)});
const hoverDropdowns=window.matchMedia('(min-width: 761px) and (hover: hover) and (pointer: fine)');
document.querySelectorAll('.nav-dropdown-toggle').forEach(button=>button.addEventListener('click',()=>{
  const parent=button.closest('.nav-dropdown');
  if(!parent)return;
  const open=!parent.classList.contains('open');
  closeDropdowns(parent);
  setDropdownOpen(parent,open);
}));
nav?.querySelectorAll('.nav-dropdown').forEach(item=>{
  item.addEventListener('mouseenter',()=>{if(!hoverDropdowns.matches)return;closeDropdowns(item);setDropdownOpen(item,true)});
  item.addEventListener('mouseleave',()=>{if(hoverDropdowns.matches)setDropdownOpen(item,false)});
});
nav?.addEventListener('mouseleave',()=>closeDropdowns());
hamburger?.addEventListener('click',()=>{
  closeDropdowns();
  const open=nav.classList.toggle('open');
  hamburger.setAttribute('aria-expanded',String(open));
  hamburger.textContent=open?'×':'☰';
  document.body.classList.toggle('menu-open',open);
});
nav?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
  closeDropdowns();
  nav.classList.remove('open');
  hamburger?.setAttribute('aria-expanded','false');
  if(hamburger)hamburger.textContent='☰';
  document.body.classList.remove('menu-open');
}));
document.addEventListener('click',event=>{if(!event.target.closest('.nav-dropdown'))closeDropdowns()});
document.querySelectorAll('[data-profile-edit]').forEach(button=>button.addEventListener('click',()=>{const form=button.closest('dialog')?.querySelector('[data-profile-form]')||button.closest('[data-profile-form]');if(!form)return;form.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(field=>field.disabled=false);button.hidden=true;form.querySelector('.profile-edit-actions').hidden=false;form.querySelector('input:not([type=hidden])')?.focus()}));
document.querySelectorAll('[data-profile-cancel]').forEach(button=>button.addEventListener('click',()=>{const form=button.closest('[data-profile-form]');form?.reset();form?.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(field=>field.disabled=true);form?.closest('dialog')?.querySelector('[data-profile-edit]')?.removeAttribute('hidden');if(form?.querySelector('.profile-edit-actions'))form.querySelector('.profile-edit-actions').hidden=true}));

const requestedDialog=new URLSearchParams(location.search).get('dialog');
if(requestedDialog==='profile'){
  document.getElementById('profile-modal')?.showModal();
  document.getElementById('admin-profile-modal')?.showModal();
}else if(requestedDialog==='password'){
  document.getElementById('password-modal')?.showModal();
  document.getElementById('admin-password-modal')?.showModal();
}

document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
    closeDropdowns();
    nav?.classList.remove('open');
    hamburger?.setAttribute('aria-expanded','false');
    document.body.classList.remove('menu-open');
  }
});

const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const revealTargets=[...new Set(document.querySelectorAll([
  'main > :not(dialog):not([hidden])',
  '.feature-grid > *','.plan-grid > *','.stats > *','.store-grid > *',
  '.photo-grid > *','.settings-grid > *','.notification-list > *',
  '.gallery-admin-grid > *','.plan-admin-grid > *',
  'footer > *','.footer-columns > *'
].join(',')))];
if(!reducedMotion&&'IntersectionObserver' in window){
  document.documentElement.classList.add('scroll-reveal-ready');
  const revealObserver=new IntersectionObserver((entries,observer)=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('is-revealed');observer.unobserve(entry.target)}
  }),{threshold:0,rootMargin:'1600px 0px 1600px 0px'});
  revealTargets.forEach((element,index)=>{
    element.classList.add('scroll-reveal');
    element.style.setProperty('--reveal-delay',`${index%5*45}ms`);
    revealObserver.observe(element);
  });
}
document.querySelectorAll('main img').forEach(image=>{
  image.decoding='async';
  if(!image.hasAttribute('loading')&&image.getBoundingClientRect().top>window.innerHeight*1.25)image.loading='lazy';
});
const scrollToTop=document.createElement('button');
scrollToTop.type='button';
scrollToTop.className='scroll-to-top';
scrollToTop.setAttribute('aria-label','Scroll to top');
scrollToTop.setAttribute('aria-hidden','true');
scrollToTop.tabIndex=-1;
scrollToTop.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
document.body.append(scrollToTop);
const updateScrollToTop=()=>{
  const visible=window.scrollY>320;
  scrollToTop.classList.toggle('is-visible',visible);
  scrollToTop.setAttribute('aria-hidden',String(!visible));
  scrollToTop.tabIndex=visible?0:-1;
};
window.addEventListener('scroll',updateScrollToTop,{passive:true});
scrollToTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:reducedMotion?'auto':'smooth'}));
updateScrollToTop();

const moneyFormat=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2});
function refreshCartTotals(){
  const cart=document.getElementById('cart-modal');
  if(!cart)return;
  let total=0;
  cart.querySelectorAll('[data-cart-item]').forEach(item=>{
    const price=Number(item.dataset.unitPrice||0);
    const quantity=Number(item.querySelector('input[name="quantity"]')?.value||0);
    const line=price*quantity;
    total+=line;
    const lineLabel=item.querySelector('[data-line-total]');
    if(lineLabel)lineLabel.textContent=moneyFormat.format(line);
  });
  const label=cart.querySelector('[data-cart-total]');
  if(label)label.textContent=moneyFormat.format(total);
}
document.addEventListener('click',event=>{
  const step=event.target.closest('[data-quantity-step]');
  if(!step||step.disabled)return;
  const control=step.closest('.quantity-control');
  const input=control?.querySelector('input[type="number"]');
  if(!input)return;
  const min=Number(input.min||1),max=Number(input.max||1);
  input.value=String(Math.max(min,Math.min(max,(Number(input.value)||min)+Number(step.dataset.quantityStep))));
  input.dispatchEvent(new Event('input',{bubbles:true}));
  if(input.closest('[data-cart-update]'))input.dispatchEvent(new Event('change',{bubbles:true}));
});
document.querySelectorAll('.cart-add-form input[name="quantity"]').forEach(input=>{
  input.addEventListener('input',()=>{
    const form=input.closest('.cart-add-form');
    const price=Number(form?.dataset.productPrice||0);
    const quantity=Math.max(0,Number(input.value)||0);
    const total=form?.querySelector('[data-selected-total]');
    if(total)total.textContent=moneyFormat.format(price*quantity);
  });
});
document.querySelectorAll('[data-cart-update]').forEach(form=>{
  const input=form.querySelector('input[name="quantity"]');
  input?.addEventListener('input',refreshCartTotals);
  let previous=Number(input?.value||1);
  form.addEventListener('change',async event=>{
    if(!event.target.matches('input[name="quantity"]'))return;
    const item=form.closest('[data-cart-item]');
    if(!item)return;
    const formData=new FormData(form);
    input.disabled=true;
    form.querySelectorAll('[data-quantity-step]').forEach(button=>button.disabled=true);
    try{
      const response=await fetch(location.href,{method:'POST',body:formData,credentials:'same-origin',headers:{'X-Requested-With':'fetch'}});
      const result=await response.json();
      if(!response.ok||!result.ok)throw new Error(result.message||'Cart quantity could not be updated.');
      previous=Number(input.value);
      const line=item.querySelector('[data-line-total]');
      if(line)line.textContent=moneyFormat.format(result.line_total);
      const total=document.querySelector('[data-cart-total]');
      if(total)total.textContent=moneyFormat.format(result.cart_total);
      const count=document.querySelector('.cart-button span');
      if(count)count.textContent=result.cart_count;
    }catch(error){
      input.value=String(previous);
      refreshCartTotals();
      toast(error.message||'Cart quantity could not be updated.');
    }finally{input.disabled=false;form.querySelectorAll('[data-quantity-step]').forEach(button=>button.disabled=false)}
  });
});
document.querySelector('[data-place-order]')?.addEventListener('submit',event=>{
  const button=event.currentTarget.querySelector('button[type="submit"],button:not([type])');
  if(button){button.disabled=true;button.textContent='Placing order…'}
});
