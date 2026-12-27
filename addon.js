
(function(){
  const fa=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const faNum=n=>new Intl.NumberFormat('fa-IR').format(n);
  function updateClock(){
    const el=document.getElementById('topbarDateBtn'); if(!el)return;
    const d=new Date(); el.textContent='امروز '+fa.format(d)+' - ساعت '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).map(faNum).join(':');
  }
  window.ModiraCalendar={
    toggle(){let existing=document.getElementById('modiraCalendar');if(existing){existing.remove();return;}
      const now=new Date(), persianFmt=new Intl.DateTimeFormat('en-u-ca-persian',{month:'numeric',year:'numeric',day:'numeric'});
      const key=d=>{const p=persianFmt.formatToParts(d);return p.find(x=>x.type==='month').value+'/'+p.find(x=>x.type==='year').value;};
      let first=new Date(now);while(key(new Date(first.getTime()-86400000))===key(now))first.setDate(first.getDate()-1);
      const start=new Date(first);start.setDate(first.getDate()-((first.getDay()+1)%7));
      const cells=[]; for(let i=0;i<42;i++){let d=new Date(start);d.setDate(start.getDate()+i);let same=d.toDateString()===now.toDateString(), inMonth=key(d)===key(now);cells.push('<span class="'+(same?'today':'')+'" style="'+(!inMonth?'opacity:.35':'')+'">'+faNum(Number(new Intl.DateTimeFormat('en-u-ca-persian',{day:'numeric'}).format(d)))+'</span>');}
      const month= new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long',year:'numeric'}).format(now);
      const pop=document.createElement('div');pop.id='modiraCalendar';pop.className='modira-calendar-pop';pop.innerHTML='<div style="display:flex;justify-content:space-between;margin-bottom:9px;font-weight:800"><span>تقویم شمسی</span><span>'+month+'</span><button onclick="ModiraCalendar.toggle()">×</button></div><div class="modira-calendar-grid">'+['ش','ی','د','س','چ','پ','ج'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div>';
      document.body.appendChild(pop);
    }
  };
  window.ModiraCalc={
    toggle(){let existing=document.getElementById('modiraCalc');if(existing){existing.remove();return;}
      const p=document.createElement('div');p.id='modiraCalc';p.className='modira-calc';p.innerHTML='<div class="modira-calc-head" id="modiraCalcDrag"><span>ماشین حساب</span><button onclick="ModiraCalc.toggle()">×</button></div><input id="modiraCalcDisplay" readonly value="0"><div class="modira-calc-grid">'+['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','C','+','='].map(k=>'<button data-k="'+k+'">'+k+'</button>').join('')+'</div>';
      document.body.appendChild(p);let expr='';const display=p.querySelector('input');p.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{let k=b.dataset.k;if(k==='C'){expr='';display.value='0';return;}if(k==='='){try{display.value=String(Function('"use strict";return ('+expr.replace(/÷/g,'/').replace(/×/g,'*').replace(/−/g,'-')+')')());expr=display.value;}catch(e){display.value='خطا';expr='';}return;}expr+=({'÷':'/','×':'*','−':'-'}[k]||k);display.value=expr;});
      const h=p.querySelector('#modiraCalcDrag');let ox=0,oy=0,moving=false;h.addEventListener('pointerdown',e=>{moving=true;ox=e.clientX-p.offsetLeft;oy=e.clientY-p.offsetTop;h.setPointerCapture(e.pointerId);});h.addEventListener('pointermove',e=>{if(moving){p.style.left=(e.clientX-ox)+'px';p.style.top=(e.clientY-oy)+'px';}});h.addEventListener('pointerup',()=>moving=false);
    }
  };
  updateClock();setInterval(updateClock,1000);
})();
