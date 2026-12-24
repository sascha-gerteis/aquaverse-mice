(function installAssistant(){
 const panel=$('eventAssistant'),launcher=$('assistantLauncher'),body=$('assistantBody'),progress=$('assistantProgress'),reply=$('assistantReply');
 const stages=['Occasion','Guests','Venue','Dining','Extras','Contact','Review'];
 const captions=['What are you planning?','When and how many guests?','Where and which package?','What would you like to serve?','Make the event your own.','Who should we contact?','Your complete event plan'];
 const guidance=['Choose any event type. I will suggest a matching starting package; you can change it.','Enter the numbers of adults and children, your preferred event date and arrival time. Leave the date blank if you are flexible.','Select all the spaces you need, then choose a package. Prices are indicative.','Choose a buffet, cuisine, meal timing, service and optional food stations.','Add or remove any experience. Enter the quantities for go-karts and cabanas when selected.','Add your company and preferred contact details. You can also describe your budget, objectives and special requests.','Everything below is linked to your event form. Review or edit any section.'];
 const stageToForm=[0,0,1,2,3,4,4];
 const storageKey='aquaverse-assistant-stage-v4';
 let phase=0,lastFocus=null;
 try{phase=Math.max(0,Math.min(6,Number(localStorage.getItem(storageKey))||0))}catch(e){}
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 function button(text,cls,fn){const n=el('button',cls,text);n.type='button';n.onclick=fn;return n}
 function live(){const q=estimate();$('assistantLive').replaceChildren(el('span','',guestCount().toLocaleString()+' guests · '+(selectedDate?dateLong(new Date(selectedDate+'T12:00:00')):'Flexible date')),el('strong','',!validGuests()?'Check guests':q.total===null?'Custom quote':money(q.total)+' incl. VAT'))}
 function sync(){updateSummary();live()}
 function go(i){phase=Math.max(0,Math.min(6,i));try{localStorage.setItem(storageKey,String(phase))}catch(e){}setStep(stageToForm[phase]);draw()}
 function heading(s){body.append(el('div','assistant-heading',s))}
 function setEvent(i){if(!events[i])return false;if(plan.event!==i)selectEvent(i,true);return true}
 function recommended(){const i=plan.event;return i===10?'bumper':(i===1||i===6)?'wave':'stage'}
 function chooseOnlySpace(id){if(!spaces.some(s=>s.id===id))return;selectedSpaces.clear();selectedSpaces.add(id);bookingIntent=false;syncSpaces();renderCalendar();sync()}
 function grid(items,isSelected,onClick){const g=el('div','chat-options');items.forEach(item=>{const b=button(item.name,isSelected(item.id)?'active':'',()=>{onClick(item.id);draw()});b.setAttribute('aria-pressed',String(isSelected(item.id)));if(item.desc)b.append(el('small','',item.desc));g.append(b)});body.append(g)}
 function field(id,label,full=false){
  const source=$(id),wrap=el('label','assistant-field'+(full?' full':''),label),input=source.cloneNode(true);
  input.removeAttribute('id');input.removeAttribute('name');input.removeAttribute('aria-label');input.value=source.value;
  input.oninput=()=>{source.value=input.value;source.dispatchEvent(new Event('input',{bubbles:true}));live()};
  if(input.tagName==='SELECT')input.onchange=input.oninput;
  wrap.append(input);return wrap
 }
 function fields(list){const row=el('div','assistant-fields');list.forEach(args=>row.append(field(...args)));body.append(row)}
 function setDate(value){return setPreferredDate(value)}
 function checkPage(){if(phase===1){if(!validGuests()){reply.textContent='Enter a total of 1–5,000 guests.';return false}if(!dateComplete()){reply.textContent=dateState().message;return false}}if(phase===5&&$('contactEmail').value&&!$('contactEmail').validity.valid){reply.textContent='Please check the email address.';return false}return true}
 function draw(){
  body.replaceChildren();progress.replaceChildren();
  stages.forEach((s,i)=>{const b=button(s,i<phase?'done':'',()=>{if(checkPage())go(i)});b.setAttribute('aria-label',s+' step '+(i+1));if(i===phase)b.setAttribute('aria-current','step');progress.append(b)});
  body.append(el('h3','',captions[phase]),el('div','chat-bubble',(phase===0?'Hey! I’m your Ghostbusters event assistant. ':'')+guidance[phase]));
  if(phase===0){grid(events.map((e,i)=>({id:i,name:e.name,desc:e.tag})),i=>plan.event===i,setEvent)}
  if(phase===1){const dateHost=el('div','date-picker-host');body.append(dateHost);mountDatePicker(dateHost);fields([['adults','Adults'],['children','Children'],['arrival','Arrival time',true]]);heading('Quick adult guest counts');grid([50,100,250,500,1000,2000].map(n=>({id:n,name:n.toLocaleString()+' adults'})),n=>num('adults')===n,n=>{$('adults').value=String(n);$('adults').dispatchEvent(new Event('input'));sync()})}
  if(phase===2){heading('Event spaces · choose one or more');grid(spaces.map(s=>({id:s.id,name:s.name})),id=>selectedSpaces.has(id),setSpaceSelection);body.append(button('Use suggested venue: '+spaces.find(s=>s.id===recommended()).name,'chat-secondary',()=>{chooseOnlySpace(recommended());draw()}));heading('Event package');grid(packages.map(p=>({id:p.id,name:p.name,desc:p.rate})),id=>plan.pkg===id,id=>{plan.pkg=id;sync()})}
  if(phase===3){heading('Buffet level');grid(foods.map(f=>({id:f.id,name:f.name,desc:f.rate?money(f.rate)+' per guest':'No additional buffet'})),id=>plan.food===id,id=>{plan.food=id;sync()});fields([['cuisine','Cuisine'],['mealTiming','Meal timing'],['mealService','Meal service',true],['dietary','Dietary requirements',true]]);heading('Food stations and beverages · optional');grid(stationNames.map(n=>({id:n,name:n})),n=>plan.stations.has(n),n=>{if(plan.stations.has(n))plan.stations.delete(n);else plan.stations.add(n);sync()})}
  if(phase===4){grid(addons.map(a=>({id:a.id,name:a.name,desc:a.rate?money(a.rate)+' starting estimate':a.id==='kart'||a.id==='cabana'?a.desc:'Price on request'})),id=>plan.addons.has(id),id=>{if(plan.addons.has(id))plan.addons.delete(id);else plan.addons.add(id);sync()});const qty=[];if(plan.addons.has('kart'))qty.push(['kartAdults','Go-kart adults'],['kartChildren','Go-kart children']);if(plan.addons.has('cabana'))qty.push(['cabanaQty','Cabanas']);if(qty.length){heading('Quantities');fields(qty)}}
  if(phase===5){fields([['company','Company',true],['contactName','Contact name'],['contactEmail','Email'],['contactPhone','Phone / WhatsApp',true],['notes','Budget / objectives / requests',true]])}
  if(phase===6){const q=estimate();const box=el('div','chat-summary');box.append(el('strong','',events[plan.event].name));const items=[['Date',selectedDate?dateLong(new Date(selectedDate+'T12:00:00')):'Flexible'],['Arrival',$('arrival').value],['Guests',num('adults')+' adults · '+num('children')+' children'],['Venues',spaceLabel()],['Package',q.p.name],['Buffet',q.f.name],['Cuisine',$('cuisine').value],['Meal',$('mealTiming').value+' · '+$('mealService').value],['Dietary',$('dietary').value||'None specified'],['Stations',[...plan.stations].join(', ')||'None'],['Extras',[...plan.addons].map(id=>addons.find(a=>a.id===id).name).join(', ')||'None'],['Go-kart',q.ka+' adult / '+q.kc+' child'],['Cabanas',String(q.cab)],['Company',$('company').value||'Not entered'],['Contact',$('contactName').value||'Not entered'],['Email / phone',[$('contactEmail').value,$('contactPhone').value].filter(Boolean).join(' · ')||'Not entered'],['Notes',$('notes').value||'None'],['Estimate',validGuests()&&q.total!==null?money(q.total)+' incl. VAT':'Custom quote']];for(const [k,v] of items){const row=el('div'),valueNode=el('b','',v);if(['Company','Contact','Email / phone','Notes','Dietary'].includes(k)&&!['Not entered','None','None specified'].includes(v))valueNode.dataset.noTranslate='';row.append(el('span','',k),valueNode);box.append(row)}body.append(box,el('div','chat-bubble','Your draft is saved in this browser. Prices and calendar availability must be confirmed by our team. No booking or payment has been made.'),button('Save & review full form','chat-primary',()=>{savePlanState(true);close();setStep(4);scrollToId('planner')}),button('Check date availability','chat-secondary',()=>{if(!validGuests()){go(1);return}savePlanState(true);close();scrollToId('availability')}),button('Download event brief','chat-secondary',downloadBrief))}
  if(phase<6){const nav=el('div','assistant-nav');if(phase>0)nav.append(button('Back','chat-secondary',()=>go(phase-1)));nav.append(button(phase===5?'Review my plan':'Continue →','chat-primary',()=>{if(checkPage())go(phase+1)}));body.append(nav)}
  live();body.scrollTop=0
 }
 const norm=s=>String(s).toLowerCase().trim().replace(/[-_]/g,' ').replace(/\s+/g,' ');
 function matchItem(list,value,alias={}){const v=norm(value);if(Object.prototype.hasOwnProperty.call(alias,v)){const id=alias[v];return list.find(x=>x.id===id)}const exact=list.find(x=>norm(x.name)===v||norm(x.id)===v);if(exact)return exact;const candidates=list.filter(x=>norm(x.name).includes(v));return v&&candidates.length===1?candidates[0]:null}
 const eventList=events.map((e,i)=>({id:i,name:e.name}));
 const eventAliases={'conference':2,'team building':1,'gala':5,'family day':0,'pool party':6,'glow party':10,'retreat':3,'celebration':7,'product launch':4,'school':8,'birthday':9};
 const venueAliases={'main stage':'stage','wave pool':'wave','glow arena':'bumper','ghostbusters':'bumper'};
 const extrasAliases={'dj':'dj','branding':'branding','go kart':'kart','go karts':'kart','cabanas':'cabana','photography':'photo','transport':'transfer','live show':'show','live shows':'show','surfing':'surf','mini golf':'golf','bumper cars':'bumperRide'};
 function writeField(id,val){let node=$(id),old=node.value;node.value=val;if(node.tagName==='SELECT'&&node.value!==val){node.value=old;return false}if(!node.validity.valid){node.value=old;return false}node.dispatchEvent(new Event('input',{bubbles:true}));return true}
 function thaiCommand(raw){
 const s=raw.trim().replace(/[๐-๙]/g,x=>String('๐๑๒๓๔๕๖๗๘๙'.indexOf(x)));
 if(!/[\u0E00-\u0E7F]/.test(s))return s;
 const translate=x=>window.miceFromThai?window.miceFromThai(x.trim()):x.trim();
 let m;
 if(/^(ยังไม่กำหนดวัน|วันยืดหยุ่น|ไม่กำหนดวัน)$/.test(s))return 'flexible date';
 if(/^(สรุป|ดูแผน|ดูราคา|ตรวจสอบแผน)$/.test(s))return 'review';
 if(/^(บันทึก|บันทึกแผน)$/.test(s))return 'save';
 if((m=s.match(/^(ผู้ใหญ่|เด็ก|ผู้ร่วมงาน|แขก)\s*[:=]?\s*([\d,]+)\s*(?:คน|ท่าน)?$/))||(m=s.match(/^([\d,]+)\s*(?:คน|ท่าน)?\s*(ผู้ใหญ่|เด็ก|ผู้ร่วมงาน|แขก)$/))){const n=/^\d/.test(m[1])?m[1]:m[2],k=/^\d/.test(m[1])?m[2]:m[1];return n+' '+(k==='เด็ก'?'children':k==='ผู้ใหญ่'?'adults':'guests')}
 if((m=s.match(/^(วันที่|วันจัดงาน)\s*[:=]?\s*(\d{4}-\d{2}-\d{2})$/))){let d=m[2],year=Number(d.slice(0,4));if(year>2400)d=String(year-543)+d.slice(4);return 'date '+d}
 if((m=s.match(/^(เพิ่ม|ลบ|เอาออก)\s*(.+)$/))){let v=translate(m[2]);const aliases={'ดีเจ':'DJ','โกคาร์ท':'go kart','คาบาน่า':'cabanas','การแสดงสด':'live shows','รถรับส่ง':'transport','ถ่ายภาพ':'photography'};v=aliases[m[2].trim()]||v;return (m[1]==='เพิ่ม'?'add ':'remove ')+v}
 if((m=s.match(/^(คาบาน่า|จำนวนคาบาน่า|โกคาร์ทผู้ใหญ่|โกคาร์ทเด็ก)\s*[:=]?\s*(\d+)$/)))return (m[1].includes('คาบาน่า')?'cabanas':m[1].includes('เด็ก')?'go kart children':'go kart adults')+' '+m[2];
 const keys=[['ข้อจำกัดด้านอาหาร','dietary'],['ประเภทอาหาร','cuisine'],['อาหารที่แพ้','dietary'],['รูปแบบบริการอาหาร','meal service'],['มื้ออาหาร','meal timing'],['ชื่อบริษัท','company'],['ชื่อผู้ติดต่อ','contact name'],['เบอร์โทรศัพท์','phone'],['เบอร์โทร','phone'],['อีเมล','email'],['เวลามาถึง','arrival'],['เวลา','arrival'],['ประเภทงาน','event'],['แพ็กเกจ','package'],['สถานที่','venue'],['บุฟเฟต์','buffet'],['งบประมาณ','budget'],['หมายเหตุ','notes']];
 const free=['company','contact name','phone','email','arrival','budget','notes','dietary'];
 for(const [th,en] of keys){if(s.startsWith(th)){let v=s.slice(th.length).replace(/^\s*[:=]?\s*/,'');if(!v)continue;if(!free.includes(en)){if(en==='buffet')v=({'พรีเมียม':'premium','ดีลักซ์':'deluxe','ลักชัวรี':'luxury','ไม่เพิ่ม':'none'})[v]||translate(v);else if(en==='cuisine')v=({'ไทย':'Thai','อินเดีย':'Indian','ฮาลาล':'Halal','มังสวิรัติ':'Vegetarian'})[v]||translate(v);else v=translate(v)}return en+' '+v}}
 return translate(s)
}
function command(part){
  let m;const raw=thaiCommand(part),p=norm(raw);if(!p)return '';
  if(['review','show plan','summary','estimate','price','total'].includes(p)){phase=6;return 'Opened your event summary.'}
  if(['save','save draft','save my plan'].includes(p)){savePlanState(true);return 'Saved your draft on this device.'}
  if(['flexible date','no date','my date is flexible','date flexible'].includes(p)){setDate('');return 'Date set to flexible.'}
  if((m=raw.match(/^(?:set\s+)?(?:event date|preferred date|date|on)\s*[:=]?\s*(.+)$/i))){return setDate(m[1].trim())?'Date set to '+m[1].trim()+'.':'Use a valid date as YYYY-MM-DD, or say flexible date.'}
  if((m=raw.match(/^(\d[\d,]*)\s*(adults?|children|kids|guests|people|pax)$/i))||(m=raw.match(/^(adults?|children|kids|guests|people|pax)\s*[:=]?\s*(\d[\d,]*)$/i))){const isNum=/^\d/.test(m[1]),n=Number((isNum?m[1]:m[2]).replace(/,/g,'')),kind=(isNum?m[2]:m[1]).toLowerCase(),id=/children|kids/.test(kind)?'children':'adults';if(!Number.isInteger(n)||n>5000||n<0)return 'Guest counts must be between 0 and 5,000.';writeField(id,String(n));if(/guests|people|pax/.test(kind))writeField('children','0');return n+' '+kind+' set.'}
  if((m=raw.match(/^(?:set\s+)?(?:event|occasion)\s*[:=]?\s*(.+)$/i))){const e=matchItem(eventList,m[1],eventAliases);if(e){setEvent(e.id);return 'Event: '+e.name+'.'}return 'Choose a listed occasion in the Occasion tab.'}
  if((m=raw.match(/^(?:set\s+)?package\s*[:=]?\s*(.+)$/i))){const a=matchItem(packages,m[1],{'vip':'vip','day':'day','gala':'gala','glow':'glow','school':'school'});if(a){plan.pkg=a.id;return 'Package: '+a.name+'.'}return 'Choose a listed package in Venue.'}
  if((m=raw.match(/^(?:set\s+)?buffet\s*[:=]?\s*(.+)$/i))||['premium buffet','deluxe buffet','luxury buffet','no buffet'].includes(p)){const a=matchItem(foods,m?m[1]:raw,{'premium':'premium','deluxe':'deluxe','luxury':'luxury','none':'none','no buffet':'none'});if(a){plan.food=a.id;return 'Buffet: '+a.name+'.'}return 'Choose deluxe, premium, luxury or no buffet.'}
  if((m=raw.match(/^(?:(set|add|remove)\s+)?venues?\s*[:=]?\s*(.+)$/i))){const s=matchItem(spaces,m[2],venueAliases);if(!s)return 'Select a listed venue in Venue.';const action=(m[1]||'set').toLowerCase();if(action==='set')chooseOnlySpace(s.id);else if(action==='add'&&!selectedSpaces.has(s.id))setSpaceSelection(s.id);else if(action==='remove'&&selectedSpaces.has(s.id)){if(selectedSpaces.size===1)return 'Keep at least one venue selected.';setSpaceSelection(s.id)}return 'Venues: '+spaceLabel()+'.'}
  if((m=raw.match(/^(add|remove)\s+(.+)$/i))){const a=matchItem(addons,m[2],extrasAliases),s=matchItem(stationNames.map(n=>({id:n,name:n})),m[2]);if(!a&&!s)return 'I could not match "'+m[2]+'". Choose a named extra or food station.';const target=a?plan.addons:plan.stations,id=(a||s).id;if(m[1].toLowerCase()==='add')target.add(id);else target.delete(id);return (m[1].toLowerCase()==='add'?'Added ':'Removed ')+(a||s).name+'.'}
  if((m=raw.match(/^(?:go[- ]?kart\s+(adults?|children|kids)|cabanas?)\s*[:=]?\s*(\d+)$/i))){const id=m[1]?(/adult/i.test(m[1])?'kartAdults':'kartChildren'):'cabanaQty',n=Number(m[2]);const max=id==='kartAdults'?num('adults'):id==='kartChildren'?num('children'):5000;if(n>max||n<0||(id==='cabanaQty'&&n<1))return 'Quantity is outside the valid range.';plan.addons.add(id==='cabanaQty'?'cabana':'kart');writeField(id,String(n));return 'Quantity set: '+n+'.'}
  const fieldDefs=[['arrival',['arrival time','arrival','time']],['company',['company name','company','organisation']],['contactName',['contact name','contact','name']],['contactEmail',['contact email','email']],['contactPhone',['contact phone','phone','whatsapp']],['cuisine',['cuisine']],['dietary',['dietary requirements','dietary','allergies']],['mealTiming',['meal timing','meal time']],['mealService',['meal service','service']],['notes',['notes','requests','budget','objectives']]];
  for(const [id,keys] of fieldDefs){for(const key of keys){if(p===key||p.startsWith(key+' ')||p.startsWith(key+':')||p.startsWith(key+'=')){let v=raw.slice(key.length).replace(/^\s*[:=]?\s*/,'').trim();const node=$(id);if(node.tagName==='SELECT'){const opt=[...node.options].find(o=>norm(o.value)===norm(v))||[...node.options].filter(o=>norm(o.value).includes(norm(v))).filter(()=>v).at(0);if(!opt)return 'Choose an available '+key+' option.';v=opt.value}if(id==='arrival'&&!/^\d{2}:\d{2}$/.test(v))return 'Use HH:MM for arrival time.';return writeField(id,v)?key+' updated.':'Check the '+key+' value.'}}}
  const directEvent=matchItem(eventList,raw,eventAliases);if(directEvent){setEvent(directEvent.id);return 'Event: '+directEvent.name+'.'}
  return 'I could not match "'+raw+'". Try "package VIP", "venue wave pool", "cuisine Thai" or use the guided controls.';
 }
 $('assistantCommandForm').onsubmit=e=>{e.preventDefault();const input=$('assistantCommand'),value=input.value.trim();if(!value)return;const parts=value.split(/;|\n|,\s+|；/).filter(Boolean);const messages=parts.map(command);sync();try{localStorage.setItem(storageKey,String(phase))}catch(e){}draw();reply.textContent=messages.join('\n');input.value='';input.focus()};
 function open(index){lastFocus=document.activeElement;panel.hidden=false;launcher.hidden=true;reply.textContent='';if(Number.isInteger(index)&&events[index]){setEvent(index);go(1)}else draw();$('assistantClose').focus()}
 document.addEventListener('mice-language-change',()=>{if(!panel.hidden)draw()});
 function close(){panel.hidden=true;launcher.hidden=false;if(lastFocus&&lastFocus.isConnected)lastFocus.focus()}
 window.openEventAssistant=open;document.querySelectorAll('.open-assistant').forEach(x=>x.onclick=()=>open());launcher.onclick=()=>open();$('assistantClose').onclick=close;$('assistantRestart').onclick=()=>{reply.textContent='You can change every detail; your existing draft has been kept.';go(0)};
 document.addEventListener('preferred-date-change',()=>{if(!panel.hidden)live()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close()});
 document.addEventListener('change',e=>{if(!panel.hidden&&!panel.contains(e.target)&&e.target.closest('#planner'))draw()});
 document.addEventListener('click',e=>{if(!panel.hidden&&!panel.contains(e.target)&&e.target.closest('[data-pkg],[data-food],[data-addon],[data-station],[data-plan-venue],[data-filter-space],[data-dining],[data-date],#addVenue'))setTimeout(draw,0)});
 if('IntersectionObserver'in window){const observe=video=>{new IntersectionObserver(es=>{if(!es[0].isIntersecting)video.pause();else if(!reduced&&!video.hidden)video.play().catch(()=>{})},{threshold:.18}).observe(video)};observe($('spaceVideo'));new IntersectionObserver(es=>{if(!es[0].isIntersecting)heroVideo.pause();else if(!reduced&&$('heroPlay').textContent==='Ⅱ')heroVideo.play().catch(()=>{})},{threshold:.15}).observe(heroVideo)}
})();
