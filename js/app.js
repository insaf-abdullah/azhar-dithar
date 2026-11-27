(function(){
'use strict';
var AD={lang:'ar',wa:'',i18n:{}};try{AD=JSON.parse(document.getElementById('ad-data').textContent)}catch(e){}
window.AD=AD;
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
window.$=$;window.$$=$$;
var T=function(k){return AD.i18n[k]||k};window.T=T;
// menu
var b=$('#burger'),nav=$('#nav');
if(b)b.addEventListener('click',function(){var o=nav.classList.toggle('open');b.setAttribute('aria-expanded',o)});
// cart (localStorage, device only)
function getCart(){try{return JSON.parse(localStorage.getItem('azhar_cart')||'{}')}catch(e){return{}}}
function setCart(c){localStorage.setItem('azhar_cart',JSON.stringify(c));badge()}
function badge(){var n=0,c=getCart();for(var k in c)n+=c[k]||0;var el=$('#cartN');if(el){el.hidden=!n;el.textContent=n}}
window.AZCart={get:getCart,set:setCart};badge();
$$('[data-add]').forEach(function(a){a.addEventListener('click',function(){var c=getCart(),s=a.getAttribute('data-add');c[s]=Math.max(1,c[s]||0);setCart(c)})});
// compare
var KEY='azhar_cmp';function cmp(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return[]}}
function cmpUi(){var l=cmp(),bar=$('#cmpbar');if(!bar)return;bar.hidden=!l.length;$('#cmpTxt').textContent=l.length+' / 2';var go=$('#cmpGo');go.href=(window.AZ_BASE||'')+'/compare?a='+encodeURIComponent(l[0]||'')+'&b='+encodeURIComponent(l[1]||'');go.style.display=l.length==2?'':'none';$$('[data-compare]').forEach(function(i){i.checked=l.indexOf(i.getAttribute('data-compare'))>-1})}
$$('[data-compare]').forEach(function(i){i.addEventListener('change',function(){var l=cmp(),s=i.getAttribute('data-compare');if(i.checked){if(l.length>=2){i.checked=false;alert(T('compareMax'));return}l.push(s)}else l=l.filter(function(x){return x!==s});localStorage.setItem(KEY,JSON.stringify(l));cmpUi()})});
var cc=$('#cmpClr');if(cc)cc.addEventListener('click',function(){localStorage.setItem(KEY,'[]');cmpUi()});cmpUi();
// misc
$$('[data-print]').forEach(function(e){e.addEventListener('click',function(){window.print()})});
$$('form[data-confirm]').forEach(function(f){f.addEventListener('submit',function(ev){if(!confirm(f.getAttribute('data-confirm')))ev.preventDefault()})});
var cs=$('#copySum');if(cs)cs.addEventListener('click',function(){var t=$('#sumPre').textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){cs.textContent=T('copy')},function(){var r=document.createRange();r.selectNodeContents($('#sumPre'));var s=getSelection();s.removeAllRanges();s.addRange(r)})});
// shared form helpers
window.AZ={
 showErr:function(form,errors){$$('.ferr',form).forEach(function(e){e.hidden=true;e.textContent=''});$$('[aria-invalid]',form).forEach(function(e){e.removeAttribute('aria-invalid')});var first=null,general=[];
  for(var k in errors){if(k==='unavailable')continue;var code=errors[k],msg=T(code)||T('generic');var wrap=form.querySelector('[data-f="'+k+'"]');
   if(wrap){var e=wrap.querySelector('.ferr');e.textContent=msg;e.hidden=false;var inp=wrap.querySelector('input,select,textarea');if(inp){inp.setAttribute('aria-invalid','true');if(!first)first=inp}}else general.push(msg)}
  return{first:first,general:general}},
 post:function(form,extra){var fd=new FormData(form);fd.set('_t',window.__t||'');for(var k in (extra||{}))fd.set(k,extra[k]);return fetch('/api/bookings',{method:'POST',body:fd,headers:{Accept:'application/json'}}).then(function(r){return r.json().then(function(j){j._status=r.status;return j},function(){return{ok:false,errors:{_:'generic'}}})})},
 imgPreview:function(inp,box){inp.addEventListener('change',function(){box.innerHTML='';var f=Array.prototype.slice.call(inp.files);if(f.length>3||f.some(function(x){return x.size>4194304||!/^image\/(jpeg|png|webp)$/.test(x.type)})){inp.value='';var p=document.createElement('p');p.className='ferr';p.setAttribute('role','alert');p.textContent=T('imgBad');box.appendChild(p);return}f.forEach(function(x){var i=document.createElement('img');i.alt='';i.src=URL.createObjectURL(x);box.appendChild(i)})})}
};
window.__t=String(Date.now());
})();
