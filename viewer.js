'use strict';
const $ = id => document.getElementById(id);
const he = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bi = (en,ru) => he(en) + '<span lang="ru">'+he(ru)+'</span>';
const nil = '—';
const formatter = (v,d=0) => v==null ? nil : Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const signed = (value,d=1) => value==null ? nil : (value>0?'+':value<0?'−':'')+formatter(Math.abs(value),d);
const color = (value,invert=false) => value==null||value===0?'flat': (value>0)!==invert?'positive':'negative';
const div = (a,b) => b ? a/b : null;
const pct = (a,b) => b==null||a==null?null:div((a-b)*100,b);
const money = value => value===null?nil:formatter(value,Number.isInteger(value)?0:2)+' IDR';
const million = value => value==null?nil:formatter(value/1e6,2)+' M IDR';
const compactMoney = value => value==null?nil:formatter(value/1e6,2);
const n = value => '<span class="num">'+he(value)+'</span>';
const t = (delta,unit='%',invert=false) => '<span class="num '+color(delta,invert)+'">'+he(signed(delta)+ (delta==null?'':unit))+'</span>';
const labels = [
 ['Paid','Полная выручка'],['Closed checks','Закрытые чеки'],['Average check','Средний чек'],
 ['Items','Позиции'],['Items / check','Позиций на чек'],['Paid / item','Выручка на позицию'],['FC rate','Доля FC']
];
const modes = {daily:['Daily','День'],weekly:['Weekly','Неделя'],monthly:['Monthly','Месяц']};
const baselines = {
 daily:{prior:['Same weekday · previous month','Тот же день недели · прошлый месяц'],history:['Same weekday · available history','Тот же день недели · доступная история']},
 weekly:{prior:['Previous complete week','Предыдущая полная неделя'],history:['Average complete week · previous month','Средняя полная неделя · прошлый месяц']},
 monthly:{prior:['Same elapsed dates · previous month','Те же даты · прошлый месяц'],history:['Same elapsed dates · historical average','Те же даты · среднее по истории']}
};
const categories = {'Food':['Food','Кухня'],'Non Alco Drinks':['Non-alcoholic drinks','Безалкогольные напитки'],
 'Alco drinks':['Alcoholic drinks','Алкогольные напитки'],'Desserts':['Desserts','Десерты'],
 'SHISA':['Shisha','Кальян'],'Остаток':['Other items','Прочие позиции']};
const bookNames={'Revenue Report':'Отчёт по выручке','Sales Mix & BCG':'Структура продаж и BCG',
 'Purchase Price Control':'Контроль закупочных цен','Marketing Activity & Promotions':'Маркетинг и промоакции'};
const fold=(a,b,x)=>'<details><summary>'+bi(a,b)+'</summary>'+x+'</details>';
const section=(a,b,x)=>'<section><h2>'+bi(a,b)+'</h2>'+x+'</section>';
const row=(a,b,v)=>'<div class="row"><span>'+bi(a,b)+'</span>'+n(v)+'</div>';
const note=(a,b)=>'<p class="note">'+bi(a,b)+'</p>';
const path=(shape)=>'<svg class="edge" viewBox="0 0 100 25" preserveAspectRatio="none" aria-hidden="true"><path d="'+shape+'"/></svg>';
const range=(from,to)=>from===to?from:from+' – '+to;
function stats(c) {
  const [paid,checks,qty,fc]=c;
  return [paid,checks,div(paid,checks),qty,div(qty,checks),div(paid,qty),div(fc*100,paid)];
}
function compact(i,v) {
  if(v==null)return nil;
  if(i===0)return compactMoney(v);
  if(i===2||i===5)return formatter(v/1000,1);
  if(i===4||i===6)return formatter(v,2);
  return formatter(v,Number.isInteger(v)?0:1);
}
function bar(value,limit,klass='') {
  const width=limit ? Math.min(100,Math.max(0,100*value/limit)) : 0;
  return '<div class="bar '+klass+'"><i style="width:'+width.toFixed(4)+'%"></i></div>';
}
function impactRows(items,maxValue) {
  return items.map(([label,value])=>{
    const width=maxValue?Math.min(50,Math.abs(value)*50/maxValue):0;
    const left=value<0?50-width:50;
    return '<div class="linechart"><span>'+he(label)+'</span><span class="diverge"><i class="'+color(value)+'" style="left:'+left+'%;width:'+width+'%"></i></span>'+
      '<span class="num '+color(value)+'">'+he(signed(value/1e6,2))+'</span></div>';
  }).join('');
}
function comparisonTable(current,base) {
  let result='<table><thead><tr><th>'+bi('Measure','Показатель')+'</th><th>'+bi('Current','Текущий')+'</th><th>'+bi('Base','База')+'</th><th>'+bi('Delta','Разница')+'</th></tr></thead><tbody>';
  labels.forEach(([en,ru],i)=>{
    const units=i===0?' · M IDR':i===2||i===5?' · k IDR':i===6?' · %':'';
    const ca=current[i],ob=base[i],delta=ca==null||ob==null?null:i===6?ca-ob:pct(ca,ob);
    result+='<tr><td>'+bi(en+units,ru)+'</td><td>'+n(compact(i,ca))+'</td><td>'+n(compact(i,ob))+'</td><td>'+t(delta,i===6?' pp':'%',i===6)+'</td></tr>';
  });
  return result+'</tbody></table>';
}
function changes(rows,isCategory=false) {
  return rows.map(([name,v,old,delta])=>{
    const [en,ru]=isCategory?(categories[name]||['Other items','Прочие позиции']):[name,''];
    return '<div class="row"><span>'+ (ru?bi(en,ru):he(en)) +'<small class="note num"> '+he(compactMoney(v))+' / '+he(compactMoney(old))+'</small></span>'+
      '<span class="num '+color(delta)+'">'+he(signed(delta/1e6,2))+'</span></div>';
  }).join('');
}
function grouped(weekly,selected) {
  if(!weekly)return '';
  const max=Math.max(0,...weekly.filter(Boolean).flat());
  const days=[['Mon','Пн'],['Tue','Вт'],['Wed','Ср'],['Thu','Чт'],['Fri','Пт'],['Sat','Сб'],['Sun','Вс']];
  return '<div class="legend">'+bi('Current','Текущий')+bi('Previous week','Прошлая неделя')+bi('Previous-month average','Среднее прошлого месяца')+'</div>'+
    note(selected==='prior'?'Selected baseline: previous complete week.':'Selected baseline: previous-month average.',
         selected==='prior'?'Активная база: предыдущая полная неделя.':'Активная база: среднее прошлого месяца.')+
    days.map(([en,ru],i)=>'<div class="mini">'+bi(en,ru)+weekly.map((w,k)=>{
      if(!w)return note('Coverage unavailable','Покрытие недоступно');
      const series=[['Current','Текущий'],['Previous week','Прошлая неделя'],['Previous-month average','Среднее прошлого месяца']][k];
      return '<div role="img" aria-label="'+he(series.join(' / ')+' · '+money(w[i]))+'" title="'+he(series.join(' / ')+' · '+money(w[i]))+'">'+bar(w[i],max,['','previous','average'][k])+'</div>';
    }).join('')+'</div>').join('');
}
function render(r,id) {
  const b=r.comparison[id],s=stats(r.core),base=b?stats(b.core):Array(7).fill(null);
  const [paid,checks,average,qty,perCheck,price,fcRate]=s;
  const delta=b?paid-base[0]:null;
  const heroDelta=pct(paid,base[0]);
  const deltas=s.map((v,i)=>i===6?(base[6]==null||v==null?null:v-base[6]):pct(v,base[i]));
  const caption=baselines[r.mode][id];
  const compareInfo=b ? '<div class="hero-note">'+bi(...caption)+'<div class="note num">'+b.dates.length+' · '+he(range(b.dates[0][0],b.dates.at(-1)[1]))+'</div></div>'+
    fold('Baseline windows','Даты базы',b.dates.map(w=>'<div class="num">'+he(range(...w))+'</div>').join('<br>')):
    note('Verified baseline coverage is missing.','Подтверждённое покрытие базы отсутствует.');
  const block=(i,value) => '<div>'+bi(...labels[i])+'<strong class="number">'+he(value)+'</strong>'+t(deltas[i])+'</div>';
  const direction=delta>=0?['above','выше']:['below','ниже'];
  const conclusion=b?note('Paid is '+million(Math.abs(delta))+' '+direction[0]+' the baseline. Closed checks '+signed(deltas[1])+'%, average check '+signed(deltas[2])+'%.',
   'Выручка '+direction[1]+' базы на '+million(Math.abs(delta))+'. Чеки '+signed(deltas[1])+'%, средний чек '+signed(deltas[2])+'%.'):'';
  let html='<section class="hero"><h1>'+bi('Revenue Drivers','Факторы выручки')+'</h1><div class="root">'+bi(...labels[0])+
    '<strong class="number">'+he(million(paid))+'</strong>'+t(heroDelta)+' <span class="num '+color(delta)+'">'+he(delta==null?nil:signed(delta/1e6,2)+' M IDR')+'</span></div>'+
    path('M50 0V12H25V25 M50 12H75V25')+'<div class="two">'+block(1,formatter(checks))+block(2,formatter(average))+'</div>'+
    path('M75 0V12H25V25 M75 12V25')+'<div class="two">'+block(4,formatter(perCheck,2))+block(5,formatter(price))+'</div>'+
    compareInfo+conclusion+'</section>';
  html+=section('Food cost','Себестоимость','<div class="row"><span>'+bi(...labels[6])+'</span><div>'+n(fcRate===null?nil:formatter(fcRate,2)+'%')+' '+t(deltas[6],' pp',true)+'</div></div>'+row('Total FC','Суммарная себестоимость',money(r.core[3])));
  if(b){
    const max=Math.max(paid,base[0],0);
    html+=section('Revenue comparison','Сравнение выручки',row('Current Paid','Текущая выручка',million(paid))+bar(paid,max)+row('Baseline Paid','Выручка базы',million(base[0]))+bar(base[0],max,'compare-base'));
    const lines=[[...labels[1]],[...labels[4]],[...labels[5]]];
    html+=section('Factor impacts','Вклад факторов',b.bridge ?
      b.bridge.map((v,i)=>row(...lines[i],signed(v/1e6,2)+' M IDR')+bar(Math.abs(v),Math.max(...b.bridge.map(Math.abs)),v<0?'negative-impact':'')).join('')+
      row('Total change','Общее изменение',signed(delta/1e6,2)+' M IDR')+note('Signed effects sum to the Paid change before display rounding.','Знаковые вклады сходятся с изменением Paid до округления.') : note('A driver denominator is zero.','Знаменатель одного из факторов равен нулю.'));
  }
  const [sc,tax,net,itemNet,gap,linesPaid]=r.finance;
  html+=section('Finance','Финансы',row('Service charge','Сервисный сбор',money(sc))+row('Tax on checks','Налог по чекам',money(tax))+
    row('Paid less service and tax','Выручка без сбора и налога',money(net))+
    '<div class="warning">'+row('Item basis less check basis','Разница товарной и чековой базы',money(gap))+'</div>'+
    row('Item revenue, net of verified item tax','Товарная выручка без подтверждённого налога',money(itemNet))+
    note(gap?'Tax reconciliation remains open. See Paid and total FC above.':'See Paid and total FC above.',
         gap?'Налоговая сверка открыта. Paid и полный FC приведены выше.':'Paid и полный FC приведены выше.'));
  const [pos,zero,paidAvg,disc,discVerified,discIdr,negative]=r.operation;
  html+=section('Operations','Операции',row('Paid checks','Платные чеки',formatter(pos))+row('Zero checks','Нулевые чеки',formatter(zero))+
    row('Average paid check','Средний платный чек',money(paidAvg))+row('Total items','Всего позиций',formatter(qty))+
    row('Paid checks with discount · verified','Платные со скидкой · сверено',formatter(disc)+' / '+formatter(discVerified))+
    row('Verified discounts','Подтверждённые скидки',money(discIdr))+(negative?row('Negative checks','Отрицательные чеки',formatter(negative)):''));
  if(r.mode!=='monthly'){
    const m=r.mtd;
    html+=section('Month to date','С начала месяца',m?'<p class="note mtd-dates">'+n(range(m[2][0],m[2][1]))+n(range(m[2][2],m[2][3]))+'</p>'+comparisonTable(stats(m[0]),stats(m[1])):note('Comparable MTD is unavailable.','Сопоставимый MTD недоступен.'));
  } else if(b) {
    html+=section('Monthly comparison','Сравнение по месяцам',comparisonTable(s,base)+fold('Comparable monthly trend','Динамика сопоставимых месяцев',(r.monthly||[]).map(([month,p])=>row(month,month,million(p))).join('')));
  }
  if(b) {
    html+=section('Category performance','Показатели категорий',note('Item revenue · current / baseline · delta, M IDR.','Товарная выручка · период / база · разница, млн IDR.')+changes(b.category,true));
    const peak=Math.max(0,...b.hours.map(x=>Math.abs(x[3])));
    html+=section('Hourly Paid change','Почасовое изменение выручки',note('Closing hour · Bali · delta, M IDR.','Час закрытия · Bali · разница, млн IDR.')+
      impactRows(b.hours.map(([label,,,delta])=>[label,delta]),peak));
    html+=section('SKU performance','Показатели SKU',note('Item revenue · current / baseline · delta, M IDR. Product names as recorded in Poster.','Товарная выручка · период / база · разница, млн IDR. Названия из Poster.')+
      changes(b.sku.slice(0,8))+fold('Remaining items','Остальные позиции',changes(b.sku.slice(8))));
  }
  if(r.weekly)html+=section('Weekday Paid','Выручка по дням недели',grouped(r.weekly,id));
  html+=section('Promotions','Промоакции',r.promotions.length?r.promotions.map(([name,count,p])=>row(name,'Чеков по позиции / товарная выручка',formatter(count)+' / '+money(p))).join('')+
    note('Explicit Poster links only. Promotional impact and spend are unverified.','Только прямые связи Poster. Эффект и расходы не подтверждены.'):
    note('No explicit promo-to-item links in the saved period. Promotion coverage remains unverified.','В сохранённом периоде прямых связей промо с позициями нет. Покрытие промо не подтверждено.'));
  const [withItems,withoutItems,prediscount,zfc,missingPrice,rec,unknownRec,closer,unknownCloser,noDetail]=r.zero;
  html+=section('Zero checks','Нулевые чеки',row('With / without items','С позициями / без',formatter(withItems)+' / '+formatter(withoutItems))+
    row('Recorded value before discount','Учтённая стоимость до скидки',money(prediscount))+row('FC on zero checks','FC нулевых чеков',money(zfc))+
    fold('Recipients and closing staff','Получатели и сотрудники закрытия',
    row('Identified card holders · checks','Установленные держатели карт · чеки',formatter(rec))+
    row('Unknown card holder · checks','Держатель не установлен · чеки',formatter(unknownRec))+
    row('Identified closers · checks','Установленные сотрудники закрытия · чеки',formatter(closer))+
    row('Unknown closer · checks','Сотрудник закрытия не установлен · чеки',formatter(unknownCloser))+
    row('No saved role detail · checks','Без сохранённой разбивки ролей · чеки',formatter(noDetail))+
    note('Card holder and closer are separate recorded roles. These fields do not prove who consumed the items.','Держатель карты и сотрудник закрытия — разные учётные роли. Поля не доказывают, кто получил позиции.')));
  html+=section('Reconciliation and methodology','Сверка и методология',
    fold('Technical details','Технические детали',row('Item revenue','Товарная выручка',money(linesPaid))+
    row('Zero-check lines without recorded prediscount price','Строки нулевых чеков без цены до скидки',formatter(missingPrice))+
    row('Snapshot','Снимок',r.stamp.slice(0,16).replace('T',' '))+
    note('Accounting dates follow Asia/Jakarta. Hourly analysis uses Bali closing hours.','Учётные даты по Asia/Jakarta. Почасовой анализ по времени закрытия Bali.')+
    (r.books?Object.entries(r.books).map(([book,value])=>row(book,bookNames[book]||'Рабочая книга',value==='NOT_UPDATED'?'Open / открыто':value)).join(''):
    note('Workbook updates are unverified for this derived monthly report.','Обновления книг для расчётного месячного отчёта не подтверждены.'))+
    (r.status==='PARTIAL'?note('Source status: partial.','Статус источника: частично подтверждено.'):''))+
    fold('Calculation notes','Методика',note('Paid = closed checks × items per check × Paid per item. The ratios use totals, including items on zero checks. FC rate uses full Paid, including service and tax.',
      'Paid = закрытые чеки × позиции на чек × Paid на позицию. Показатели используют суммы, включая позиции нулевых чеков. FC делится на полную Paid, включая сбор и налог.')+
    note('Effects substitute checks, items per check and Paid per item in sequence. Category and SKU amounts are item revenue. Hourly amounts are Paid. Do not add these decompositions together.',
      'Факторы заменяются последовательно: чеки, позиции на чек, Paid на позицию. Категории и SKU используют товарную выручку. Часы используют Paid. Эти разложения не суммируются.')+
    note('Baselines use verified dates and ratios of sums. Weekly MTD ends on the report end date.','Базы используют подтверждённые даты и отношения сумм. Недельный MTD заканчивается датой отчёта.')));
  return html;
}

const context={data:null,selected:'daily',chosen:'prior',route:null};
function change(mode,route,chosen='prior') {
  if(!modes[mode])mode='daily';
  if(!baselines[mode][chosen])chosen='prior';
  const urls=Object.keys(context.data).filter(key=>key.startsWith(mode+'/')).sort().reverse();
  if(!urls.includes(route))route=urls[0];
  if(!route)return;
  context.selected=mode;
  context.chosen=chosen;
  context.route=route;
  const r=context.data[route];
  $('modes').innerHTML=Object.entries(modes).map(([key,label])=>'<button type="button" data-mode="'+key+'" aria-pressed="'+(mode===key)+'">'+bi(...label)+'</button>').join('');
  $('dates').innerHTML=urls.map(key=>{
    const v=context.data[key];
    return '<option value="'+he(key)+'"'+(key===route?' selected':'')+'>'+he(range(v.start,v.end))+'</option>';
  }).join('');
  $('baseline').innerHTML=Object.entries(baselines[mode]).map(([key,label])=>'<option value="'+key+'"'+(chosen===key?' selected':'')+'>'+he(label.join(' / '))+'</option>').join('');
  $('body').innerHTML=render(r,chosen);
}
function routeFromHash(){
  const [mode,period,chosen]=(location.hash.slice(1)||'daily/latest/prior').split('/');
  change(mode,mode+'/'+period,chosen);
}
function jump(mode,route,chosen='prior'){
  const hash=(route||mode+'/latest')+'/'+chosen;
  if(location.hash.slice(1)===hash)routeFromHash();
  else location.hash=hash;
}
$('modes').addEventListener('click',e=>{
  const button=e.target.closest('button[data-mode]');
  if(button)jump(button.dataset.mode);
});
$('dates').addEventListener('change',e=>jump(context.selected,e.target.value,context.chosen));
$('baseline').addEventListener('change',e=>jump(context.selected,context.route,e.target.value));
$('archive').onclick=()=>{
  const panel=$('archive-panel');
  panel.hidden=!panel.hidden;
  $('archive').setAttribute('aria-expanded',String(!panel.hidden));
  if(panel.hidden)return;
  panel.innerHTML=Object.entries(modes).map(([mode,label])=>'<h2>'+bi(...label)+'</h2>'+
    Object.entries(context.data).filter(([k])=>k.startsWith(mode+'/')).sort().reverse().map(([k,v])=>'<a class="archive-link" href="#'+he(k)+'/prior">'+he(range(v.start,v.end))+'</a>').join('')).join('');
};
$('archive-panel').addEventListener('click',e=>{
  if(e.target.closest('a')){$('archive-panel').hidden=true;$('archive').setAttribute('aria-expanded','false');}
});
window.addEventListener('hashchange',()=>{if(context.data)routeFromHash();});

function exportPng() {
  const r=context.data[context.route],comp=r.comparison[context.chosen],v=stats(r.core);
  const canvas=document.createElement('canvas');
  canvas.width=936;canvas.height=1220;
  const g=canvas.getContext('2d');
  g.fillStyle='#1c1c1c';g.fillRect(0,0,canvas.width,canvas.height);
  const line=(value,y,size,color='#f5f5f5',weight=400)=>{
    g.font=weight+' '+size+'px system-ui';g.fillStyle=color;g.fillText(value,52,y,832);
  };
  line('MAMU.  MANAGEMENT ANALYTICS',82,35,'#f5f5f5',750);
  line('Управленческая аналитика',119,25,'#a6a6a6');
  line(range(r.start,r.end),176,31);
  line('Paid / Полная выручка',244,28,'#a6a6a6');
  line(million(v[0]),325,76,'#f5f5f5',750);
  if(comp){
    const delta=pct(v[0],comp.core[0]);
    line(signed(delta)+'%  ·  '+signed((v[0]-comp.core[0])/1e6,2)+' M IDR',392,38,delta<0?'#f26660':'#8fbaa3',650);
    const [en,ru]=baselines[r.mode][context.chosen];
    line(en,438,25);line(ru,472,22,'#a6a6a6');
  }
  const pairs=[[labels[1],formatter(v[1])],[labels[2],money(v[2])],[labels[4],formatter(v[4],2)],
    [labels[5],money(v[5])],[labels[6],v[6]===null?nil:formatter(v[6],2)+'%'],[['Total FC','Суммарный FC'],money(r.core[3])]];
  pairs.forEach(([[en,ru],value],i)=>{
    const y=548+i*103;
    g.fillStyle='#3b3b3b';g.fillRect(52,y-33,832,1);
    line(en,y,28);line(ru,y+32,22,'#a6a6a6');
    g.font='650 34px system-ui';g.textAlign='right';g.fillStyle='#f5f5f5';g.fillText(value,884,y+12,410);g.textAlign='left';
  });
  line(r.finance[4]?'Tax reconciliation open / Налоговая сверка открыта':'Period summary / Сводка периода',1187,23,r.finance[4]?'#e5b671':'#a6a6a6');
  canvas.toBlob(blob=>{
    if(!blob)return;
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='MAMU-V2-'+r.mode+'-'+r.end+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1200);
  },'image/png');
}
$('export').onclick=exportPng;
$('lock').onclick=()=>location.reload();

async function openBundle(secret){
  const result=await fetch('reports.bin',{cache:'no-store',redirect:'error',credentials:'omit'});
  if(!result.ok)throw new TypeError('archive unavailable');
  const raw=new Uint8Array(await result.arrayBuffer()), decoder=new TextDecoder(), text=new TextEncoder();
  if(raw.length<49||decoder.decode(raw.slice(0,4))!=='RPT1')throw new TypeError('archive invalid');
  const material=await crypto.subtle.importKey('raw',text.encode(secret),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:raw.slice(4,20),iterations:600000},material,{name:'AES-GCM',length:256},false,['decrypt']);
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(20,32),additionalData:text.encode('report-bundle:v1')},key,raw.slice(32));
  return JSON.parse(decoder.decode(clear));
}
let unlocking=false;
$('unlock').addEventListener('submit',async e=>{
  e.preventDefault();
  if(unlocking)return;
  unlocking=true;
  const candidate=$('password').value.trim();
  $('password').value='';
  $('message').innerHTML=bi('Opening archive…','Открываю архив…');
  try{
    if(!window.isSecureContext||!window.crypto||!crypto.subtle)throw new TypeError('https required');
    context.data=await openBundle(candidate);
    routeFromHash();
    $('unlock').hidden=true;
    $('dashboard').hidden=false;
  }catch(error){
    context.data=null;
    $('message').innerHTML=error.name==='OperationError'?bi('Password did not match.','Пароль не подошёл.'):
      bi('Could not open the archive. Check your connection and open the HTTPS link in Safari or Chrome.','Не удалось открыть архив. Проверьте подключение и откройте HTTPS-ссылку в Safari или Chrome.');
  }finally{unlocking=false;}
});
