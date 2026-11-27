(function(){
var form=$('#wizForm');if(!form)return;
var steps=$$('.wstep',form),prog=$$('#wizProg li'),cur=1,N=7;
var back=$('#wBack'),next=$('#wNext'),send=$('#wSend'),err=$('#wizErr');
var DK='azhar_draft_wiz';
function val(n){var e=form.querySelector('[name="'+n+'"]:checked');return e?e.value:''}
function vals(n){return $$('[name="'+n+'"]:checked',form).map(function(e){return e.value})}
function state(){return{occasion:val('occasion'),roses:val('roses'),tier:val('tier')||'trio',custom_count:form.elements.custom_count.value,colors:vals('colors'),custom_colors:form.elements.custom_colors.value,height_cm:form.elements.height_cm.value,service:val('service'),notes:form.elements.notes.value}}
function go(n){cur=n;steps.forEach(function(s,i){s.hidden=(i+1)!==n});prog.forEach(function(p,i){p.className=(i+1)<n?'done':(i+1)===n?'cur':''});back.hidden=n===1;next.hidden=n===N;send.hidden=n!==N;err.hidden=true;if(n===N)renderSummary();var lg=steps[n-1].querySelector('legend');lg.setAttribute('tabindex','-1');window.scrollTo({top:form.getBoundingClientRect().top+scrollY-120,behavior:'smooth'});lg.focus({preventScroll:true})}
function fail(m){err.textContent=m;err.hidden=false}
function validate(n){var s=state();
 if(n===1&&!s.occasion){fail(T('chooseOne'));return false}
 if(n===2&&!s.roses){fail(T('chooseOne'));return false}
 if(n===3&&!s.colors.length){fail(T('chooseColor'));return false}
 if(n===4){var h=parseInt(s.height_cm);if(!(h>=60&&h<=300)){fail(T('needHeight'));return false}}
 if(n===5&&!s.service){fail(T('chooseOne'));return false}
 return true}
next.addEventListener('click',function(){if(validate(cur)){save();go(cur+1)}});
back.addEventListener('click',function(){go(cur-1)});
// dynamic bits
function sync(){$('#tierBox').hidden=val('roses')!=='three';$('#customBox').hidden=val('roses')!=='custom';$('#customColorBox').hidden=vals('colors').indexOf('Custom Colors')<0}
form.addEventListener('change',function(e){sync();if(e.target.type!=='file')save()});
var r=$('#hRange'),nIn=$('#hNum'),out=$('#hOut');
r.addEventListener('input',function(){nIn.value=r.value;out.textContent=r.value;save()});nIn.addEventListener('input',function(){if(nIn.value){r.value=nIn.value;out.textContent=nIn.value}});
AZ.imgPreview($('#refFile'),$('#refPrev'));
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
var L={occasion:{ar:{engagement:'خطوبة',wedding:'زفاف','store-opening':'افتتاح محل',birthday:'عيد ميلاد',photoshoot:'جلسة تصوير',other:'مناسبة أخرى'},en:{engagement:'Engagement',wedding:'Wedding','store-opening':'Store opening',birthday:'Birthday',photoshoot:'Photoshoot',other:'Other occasion'}},
 roses:{ar:{one:'وردة واحدة',three:'ثلاث وردات',custom:'مجموعة مخصصة'},en:{one:'One flower',three:'Three flowers',custom:'Custom group'}},
 service:{ar:{rental:'تأجير فقط',install:'تأجير وتركيب',styling:'تأجير وتنسيق كامل',custom:'تصميم خاص'},en:{rental:'Rental only',install:'Rental & installation',styling:'Rental & full styling',custom:'Bespoke design'}},
 color:{ar:{'Ivory':'عاجي','Dusty Rose':'وردي غباري','Burgundy':'عنابي','Peach':'خوخي','Butter Yellow':'أصفر زبدي','Custom Colors':'ألوان مخصصة'},en:{}}};
function lab(k,v){var m=L[k][AD.lang];return (m&&m[v])||v}
var lastEst=null;
function renderSummary(){var s=state(),box=$('#sumBox');box.textContent=T('checking');
 fetch('/api/estimate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(s)}).then(function(x){return x.json()}).then(function(j){lastEst=j;
  var rows=[[AD.lang==='en'?'Occasion':'المناسبة',lab('occasion',s.occasion)],[AD.lang==='en'?'Flowers':'الورود',lab('roses',s.roses)+(s.roses==='three'?' ('+(s.tier==='luxe'?(AD.lang==='en'?'Luxe':'الفاخرة'):(AD.lang==='en'?'Trio':'الثلاثية'))+')':'')+(s.roses==='custom'?' × '+s.custom_count:'')],
   [AD.lang==='en'?'Colours':'الألوان',s.colors.map(function(c){return lab('color',c)}).join(AD.lang==='en'?', ':'، ')+(s.custom_colors?' ('+s.custom_colors+')':'')],[AD.lang==='en'?'Height':'الارتفاع',s.height_cm+(AD.lang==='en'?' cm':' سم')],[AD.lang==='en'?'Service':'الخدمة',lab('service',s.service)]];
  var h='<dl>'+rows.map(function(r){return '<div><dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd></div>'}).join('')+'</dl>';
  var amt=Number(j.rental_estimate).toLocaleString('en-US')+(AD.lang==='en'?' EGP':' ج.م');
  if(j.manual){h+='<div class="manual" role="note"><b>'+esc(T('manual'))+'</b><ul>'+j.reasons.map(function(x){return T('r_'+x)!=='r_'+x?'<li>'+esc(T('r_'+x))+'</li>':''}).join('')+'</ul></div>';
   if(j.rental_estimate)h+='<p class="fine">'+esc(T('estLabel'))+' ('+esc(T('from'))+' '+amt+')</p>'}
  else h+='<p class="est">'+esc(T('estLabel'))+': '+amt+'</p>';
  h+='<p class="fine">'+esc(T('estNote'))+'</p>';box.innerHTML=h}).catch(function(){box.textContent=T('generic')})}
// draft
var SAFE=['occasion','roses','tier','colors','height_cm','service','custom_count','custom_colors','notes','event_date','area','address'];
function save(){var s=state();s.event_date=form.elements.event_date.value;s.area=form.elements.area.value;s.address=form.elements.address.value;localStorage.setItem(DK,JSON.stringify(s))}
form.addEventListener('input',function(e){if(e.target.type!=='file')save()});
try{var raw=localStorage.getItem(DK);if(raw){var d=JSON.parse(raw),any=false;
 ['occasion','roses','tier','service'].forEach(function(k){if(d[k]){var e=form.querySelector('[name="'+k+'"][value="'+d[k]+'"]');if(e){e.checked=true;any=true}}});
 (d.colors||[]).forEach(function(c){var e=form.querySelector('[name="colors"][value="'+c+'"]');if(e){e.checked=true;any=true}});
 ['height_cm','custom_count','custom_colors','notes','event_date','area','address'].forEach(function(k){if(d[k]){form.elements[k].value=d[k]}});if(d.height_cm){r.value=d.height_cm;out.textContent=d.height_cm}
 if(any){var n=$('#draftNote');n.hidden=false;n.innerHTML='<span></span><button type="button"></button>';n.firstChild.textContent=T('draft');n.lastChild.textContent=T('clearDraft');n.lastChild.addEventListener('click',function(){localStorage.removeItem(DK);location.reload()})}}}catch(e){}
sync();go(1);
form.addEventListener('submit',function(e){e.preventDefault();if(cur!==N)return;var s=state();
 var errs={},v=function(k){return form.elements[k].value.trim()};
 if(v('customer_name').length<2)errs.customer_name='name';
 var ph=v('phone').replace(/[\s-]/g,'');if(!/^(\+?20|0)?1[0125]\d{8}$/.test(ph)&&!/^\+\d{8,15}$/.test(ph))errs.phone='phone';
 if(v('email')&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email')))errs.email='email';
 if(!v('event_date'))errs.event_date='date';if(!v('area'))errs.area='area';if(v('address').length<5)errs.address='address';
 if(Object.keys(errs).length){var r2=AZ.showErr(form,errs);if(r2.first){r2.first.scrollIntoView({block:'center'});r2.first.focus()}return}
 var btn=send;btn.disabled=true;var old=btn.textContent;btn.textContent=T('sending');
 var w={roses:s.roses,tier:s.tier,custom_count:s.custom_count,colors:s.colors,custom_colors:s.custom_colors,height_cm:s.height_cm,service:s.service};
 var extra={kind:'custom',occasion:s.occasion,wizard:JSON.stringify(w),colors:s.colors.map(function(c){return lab('color',c)}).join(', ')+(s.custom_colors?' ('+s.custom_colors+')':''),services:lab('service',s.service)};
 AZ.post(form,extra).then(function(j){if(j.ok){localStorage.removeItem(DK);location.href=j.redirect;return}
  btn.disabled=false;btn.textContent=old;var r3=AZ.showErr(form,j.errors||{});var m=r3.general.slice();if(j.errors&&j.errors._)m.push(T(j.errors._));if(j.errors&&j.errors.ref)m.push(T(j.errors.ref));if(j.errors&&j.errors.occasion)m.push(T('occasion'));if(m.length)fail(m.join(' '));if(r3.first){r3.first.scrollIntoView({block:'center'});r3.first.focus()}})
 .catch(function(){btn.disabled=false;btn.textContent=old;fail(T('generic'))})});
})();
