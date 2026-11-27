(function(){
var form=$('#bookForm');if(!form)return;
var DK='azhar_draft_book';
var items=$$('.item',form);
function qin(it){return $('input[type=number]',it)}
function fmt(n){return Number(n).toLocaleString('en-US')+(AD.lang==='en'?' EGP':' ج.م')}
function summary(){var ul=$('#sumList'),tot=0,n=0;ul.innerHTML='';items.forEach(function(it){var q=parseInt(qin(it).value)||0;if(q>0){n++;tot+=q*(+it.dataset.price);var li=document.createElement('li');li.innerHTML='<span></span><b></b>';li.firstChild.textContent=it.dataset.name+' × '+q;li.lastChild.textContent=fmt(q*(+it.dataset.price));ul.appendChild(li)}});
 if(!n){ul.innerHTML='<li class="muted">'+(AD.lang==='en'?'No designs added yet':'لم تُضف تصاميم بعد')+'</li>'}
 var t=$('#sumTot');t.hidden=!n;t.textContent=(AD.lang==='en'?'Rental total: ':'مجموع الإيجار: ')+fmt(tot);
 var c={};items.forEach(function(it){var q=parseInt(qin(it).value)||0;if(q>0)c[it.dataset.slug]=q});AZCart.set(c);}
items.forEach(function(it){$$('[data-q]',it).forEach(function(b){b.addEventListener('click',function(){var i=qin(it);i.value=Math.max(0,Math.min(10,(parseInt(i.value)||0)+(+b.dataset.q)));summary();save()})});qin(it).addEventListener('input',function(){summary();save()})});
// prefill from cart / ?product / ?date
var cart=AZCart.get(),pre=form.dataset.pre,qs=new URLSearchParams(location.search);
if(pre){cart[pre]=Math.max(1,cart[pre]||0)}
items.forEach(function(it){if(cart[it.dataset.slug])qin(it).value=cart[it.dataset.slug]});
if(qs.get('date'))$('#b_event_date').value=qs.get('date');
// availability check on dates
function check(){var s=$('#b_event_date').value,e=$('#b_return_date').value||s;if(!s)return;
 items.forEach(function(it){var a=$('[data-av]',it);a.className='av av-ask';a.textContent=T('checking')});
 fetch('/api/availability?start='+s+'&end='+e).then(function(r){return r.json()}).then(function(j){if(!j.ok){items.forEach(function(it){var a=$('[data-av]',it);a.className='av av-ask';a.textContent=T('pickdate')});return}
  items.forEach(function(it){var a=$('[data-av]',it),d=j.items[it.dataset.slug];if(!d)return;var q=parseInt(qin(it).value)||0;
   if(d.available<=0){a.className='av av-no';a.textContent=T('taken')}else{a.className='av av-yes';a.textContent=T('avail')+(d.available<3?' ('+d.available+')':'');qin(it).max=Math.min(10,d.available)}
   it.dataset.av=d.available;if(q>d.available){qin(it).value=d.available;summary()}})}).catch(function(){})}
$('#b_event_date').addEventListener('change',function(){var r=$('#b_return_date');if(!r.value||r.value<this.value)r.value=this.value;r.min=this.value;check()});$('#b_return_date').addEventListener('change',check);
// draft (device only; no phone/email)
var SAFE=['occasion','event_date','return_date','start_time','end_time','area','address','budget','colors','notes'];
function save(){var d={q:{}};SAFE.forEach(function(k){var e=form.elements[k];if(e)d[k]=e.value});items.forEach(function(it){var q=parseInt(qin(it).value)||0;if(q)d.q[it.dataset.slug]=q});localStorage.setItem(DK,JSON.stringify(d))}
form.addEventListener('input',function(e){if(e.target.type!=='file')save()});
var raw=localStorage.getItem(DK),restored=false;
if(raw&&!pre&&!qs.get('date')){try{var d=JSON.parse(raw);SAFE.forEach(function(k){if(d[k]&&form.elements[k])form.elements[k].value=d[k];restored=restored||!!d[k]});items.forEach(function(it){if(d.q&&d.q[it.dataset.slug]){qin(it).value=d.q[it.dataset.slug];restored=true}})}catch(e){}}
if(restored){var n=$('#draftNote');n.hidden=false;n.innerHTML='<span></span><button type="button"></button>';n.firstChild.textContent=T('draft');n.lastChild.textContent=T('clearDraft');n.lastChild.addEventListener('click',function(){localStorage.removeItem(DK);localStorage.removeItem('azhar_cart');location.href=(window.AZ_BASE||'')+'/booking'})}
summary();if($('#b_event_date').value)check();
AZ.imgPreview($('#refFile'),$('#refPrev'));
form.addEventListener('submit',function(e){e.preventDefault();var btn=$('#bSend'),er=$('#bErr');er.hidden=true;
 // client-side checks mirror server
 var errs={},v=function(k){return form.elements[k]?form.elements[k].value.trim():''};
 if(v('customer_name').length<2)errs.customer_name='name';
 if(!/^(\+?20|0)?1[0125][\d\s-]{8,12}$/.test(v('phone').replace(/[\s-]/g,'').replace(/^(\+?20|0)?/,function(m){return m}))&&!/^\+\d{8,15}$/.test(v('phone').replace(/[\s-]/g,'')))errs.phone='phone';
 if(v('email')&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email')))errs.email='email';
 if(!v('occasion'))errs.occasion='occasion';if(!v('event_date'))errs.event_date='date';if(!v('area'))errs.area='area';if(v('address').length<5)errs.address='address';
 var any=items.some(function(it){return (parseInt(qin(it).value)||0)>0});var ie=$('#itemsErr');ie.hidden=true;
 if(!any){ie.textContent=T('none');ie.hidden=false}
 if(Object.keys(errs).length||!any){var r=AZ.showErr(form,errs);if(!any)ie.hidden=false;(r.first||ie).scrollIntoView({block:'center'});if(r.first)r.first.focus();return}
 btn.disabled=true;var old=btn.textContent;btn.textContent=T('sending');
 AZ.post(form).then(function(j){if(j.ok){localStorage.removeItem(DK);localStorage.removeItem('azhar_cart');location.href=j.redirect;return}
  btn.disabled=false;btn.textContent=old;var errors=j.errors||{};var r=AZ.showErr(form,errors);var msgs=r.general.slice();
  if(errors.items){ie.textContent=T(errors.items);ie.hidden=false;if(errors.unavailable)check()}
  if(errors._)msgs.push(T(errors._));if(errors.ref)msgs.push(T(errors.ref));if(msgs.length){er.textContent=msgs.join(' ');er.hidden=false}
  (r.first||ie.hidden?r.first:ie)&&(r.first||ie).scrollIntoView({block:'center'});if(r.first)r.first.focus();else if(!msgs.length&&ie.hidden){er.textContent=T('generic');er.hidden=false}
 }).catch(function(){btn.disabled=false;btn.textContent=old;er.textContent=T('generic');er.hidden=false})});
})();
