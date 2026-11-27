(function(){
var imgs=$$('[data-thumb]'),main=$('#gmainImg'),cur=0,dlg=$('#lightbox');
function show(i){cur=(i+imgs.length)%imgs.length;var s=imgs[cur].getAttribute('data-src');main.src=s;imgs.forEach(function(b,j){b.setAttribute('aria-current',j===cur)});if(dlg&&dlg.open)$('#lbImg').src=s}
imgs.forEach(function(b,i){b.addEventListener('click',function(){show(i)})});
var gm=$('.gmain');if(gm&&dlg&&dlg.showModal){gm.addEventListener('click',function(){$('#lbImg').src=main.src;dlg.showModal()});$('#lbClose').addEventListener('click',function(){dlg.close()});$('#lbPrev').addEventListener('click',function(){show(cur-1)});$('#lbNext').addEventListener('click',function(){show(cur+1)});dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close()});document.addEventListener('keydown',function(e){if(!dlg.open)return;if(e.key==='ArrowLeft')show(cur+(document.dir==='rtl'?1:-1));if(e.key==='ArrowRight')show(cur+(document.dir==='rtl'?-1:1))})}
var f=$('#availForm');if(f){f.addEventListener('submit',function(e){e.preventDefault();var d=$('#availDate').value,r=$('#availRes');if(!d){r.className='availres';r.textContent=T('pickdate');return}
 r.className='availres';r.textContent=T('checking');
 fetch('/api/availability?start='+d+'&slug='+encodeURIComponent(f.dataset.slug)).then(function(x){return x.json()}).then(function(j){if(!j.ok){r.className='availres no';r.textContent=T('date');return}var it=j.items[f.dataset.slug];var n=it?it.available:0;
  r.className='availres '+(n>0?'ok':'no');r.textContent=n>0?T('avail')+(n<3?' ('+n+')':''):T('taken');
  var a=$('#stickyBook'),b=$('.pinfo .btn-lg');[a,b].forEach(function(x){if(x)x.href=(window.AZ_BASE||'')+'/booking?product='+encodeURIComponent(f.dataset.slug)+'&date='+d})}).catch(function(){r.className='availres no';r.textContent=T('generic')})})}
})();
