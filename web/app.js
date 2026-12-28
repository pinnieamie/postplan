const $=id=>document.getElementById(id), P=Planner;
const today=()=>P.key(new Date()), readable=(d,opt)=>new Intl.DateTimeFormat('en-US',opt).format(d);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const showTime=p=>readable(new Date(p.at),{hour:'numeric',minute:'2-digit'});
const dateLabel=d=>readable(P.day(d),{weekday:'long',month:'short',day:'numeric'});
let week=P.monday(today()),date='',filter='Week',selected='',owner='',localKey='',state={posts:[],rev:0,dirty:false};
let timer=0, saving=false, tabChanged=false;
function notify(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3400)}
function warn(t=''){$('notice').textContent=t;$('notice').hidden=!t}
function openDialog(title,content){
 $('dialogTitle').textContent=title;$('inside').innerHTML=content;$('warning').textContent='';
 if(!$('modal').open)$('modal').showModal();
}
function closeDialog(){$('modal').close()}
function fail(e){if($('modal').open)$('warning').textContent=e.message;else warn(e.message)}
$('close').onclick=closeDialog;
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
function save(next){
 if(tabChanged)throw Error('Another tab has saved a change. Download a backup from Files, then reload this page.');
 const value={rev:next.rev,dirty:next.dirty,posts:P.validate(next.posts)};
 if(!localKey)throw Error('Wait until your planner loads.');
 try{localStorage.setItem(localKey,JSON.stringify(value))}catch{throw Error('Browser storage is unavailable. Allow storage or export a backup.')}
 state=value;
}
function setPosts(posts,msg,focus){
 try{save({...state,dirty:true,posts})}catch(e){fail(e);return}
 if(focus){week=P.monday(P.local(focus.at).slice(0,10));date='';filter='Week';selected=focus.id;$('find').value=''}
 closeDialog();render();notify(msg);
}
function thumbnail(p,full=false){
 const src=p.image||covers[p.art];
 if(!src)return full?'':`<i class="thumb">${icon('photo')}</i>`;
 return `<img alt="" class="${full?'art':'thumb'} ${p.image&&full?'upload':''}" src="${esc(src)}">`;
}
function info(p,detail=false){
 return `<div class="meta"><span class="channel">${channelIcon(p.channel)} ${p.channel}</span><time>${showTime(p)}</time>${detail?badge(p):''}</div>`
}
function badge(p){return `<span class="badge ${p.status}">${p.status}</span>`}
function preview(p){
 return thumbnail(p,true)+info(p,true)+`<p class="caption">${esc(p.text)}</p><small>${dateLabel(P.key(new Date(p.at)))} · ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'Local time')}</small>`
}
function render(){
 const dayOf=p=>P.key(new Date(p.at)),days=Array.from({length:7},(_,i)=>P.move(week,i));
 const posts=state.posts.slice().sort((a,b)=>a.at.localeCompare(b.at));
 const weekly=posts.filter(p=>days.includes(dayOf(p)));
 $('range').textContent=readable(P.day(week),{month:'long',day:'numeric'})+' – '+readable(P.day(days[6]),{month:'short',day:'numeric',year:'numeric'});
 $('summary').textContent=weekly.filter(x=>x.status==='Scheduled').length+' scheduled this week, '+posts.filter(x=>x.status==='Draft').length+' drafts in total';
 $('days').innerHTML=days.map((d,i)=>{
   const marks=weekly.filter(p=>dayOf(p)===d).map(p=>'<em class="'+p.status.toLowerCase()+'"></em>');
   return `<button data-day="${d}" aria-label="${dateLabel(d)}, ${marks.length} posts" aria-pressed="${date===d}" class="${date===d?'active':d===today()?'now':''}">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}<b>${P.day(d).getDate()}</b><span class="marks">${marks.slice(0,4).join('')}</span></button>`;
 }).join('');
 $('tabs').innerHTML=['Week','Drafts','Done','All posts'].map(t=>`<button data-tab="${t}" aria-pressed="${t===filter}" class="${t===filter?'selected':''}">${t}</button>`).join('');
 const q=$('find').value.toLowerCase().trim();
 const matches=posts.filter(p=>(filter==='Week'?days.includes(dayOf(p))&&(!date||date===dayOf(p)):filter==='All posts'||p.status===(filter==='Done'?'Done':'Draft'))&&[p.text,p.channel,p.status].join(' ').toLowerCase().includes(q));
 const focus=matches.find(p=>p.id===selected)||matches[0];selected=focus?.id||'';
 let last='';
 $('feed').innerHTML=matches.map(p=>{
   const d=dayOf(p), heading=last===d?'':`<h3 class="group">${d===today()?'Today, ':''}${dateLabel(d)}${d.slice(0,4)!==today().slice(0,4)?' '+d.slice(0,4):''}</h3>`;last=d;
   return heading+`<article class="row ${p===focus?'selected':''}"><button class="open" data-id="${p.id}" aria-pressed="${p===focus}">${thumbnail(p)}<div class="info">${info(p)}<div class="line">${esc(p.text)}</div></div></button><div class="manage">${badge(p)}<button class="icon plain" aria-label="Post actions" data-menu="${p.id}">${icon('menu')}</button></div></article>`
 }).join('')||`<div class="empty">${icon('cal')}<strong>${q?'No matching posts':date?'Nothing planned for '+dateLabel(date):'No posts in this view'}</strong><button id="emptyAction">${q?'Clear search':'Create a post'}</button></div>`;
 if($('emptyAction'))$('emptyAction').onclick=()=>{if(q){$('find').value='';render()}else editor()};
 $('preview').innerHTML=focus?preview(focus):'<div class="empty">Choose a post to see its preview.</div>';
 $('actions').hidden=!focus;$('copy').disabled=!focus;$('doneText').textContent=focus?.status==='Done'?'Reopen':'Mark done';
 $('syncLabel').textContent=!owner?'On device':state.dirty?'Sync changes':state.rev?'Synced':'Sync';
}
function moveWeek(n){week=n?P.move(week,7*n):P.monday(today());date='';filter='Week';$('find').value='';render()}
$('prev').onclick=()=>moveWeek(-1);$('next').onclick=()=>moveWeek(1);$('today').onclick=()=>moveWeek(0);
$('days').onclick=e=>{const d=e.target.closest('button')?.dataset.day;if(d){date=d===date?'':d;filter='Week';$('find').value='';render()}};
$('tabs').onclick=e=>{const t=e.target.dataset.tab;if(t){filter=t;date='';render()}};
$('find').oninput=render;
const current=()=>state.posts.find(p=>p.id===selected);
$('feed').onclick=e=>{
 const b=e.target.closest('button');if(!b||!(b.dataset.id||b.dataset.menu))return;
 selected=b.dataset.id||b.dataset.menu;render();
 if(b.dataset.menu||matchMedia('(max-width:800px)').matches)menu(current());
};
$('new').onclick=()=>editor();
$('edit').onclick=()=>editor(current());
$('copy').onclick=()=>copyCaption(current());
$('done').onclick=()=>toggle(current());
async function copyCaption(p){
 try{await navigator.clipboard.writeText(p.text);closeDialog();notify('Caption copied')}
 catch{openDialog('Copy caption',`<textarea id="clip" rows="7" readonly>${esc(p.text)}</textarea>`);$('clip').select()}
}
function toggle(p){
 const next={...p,status:p.status==='Done'?'Scheduled':'Done'};
 setPosts(state.posts.map(v=>v.id===p.id?next:v),next.status==='Done'?'Marked done':'Post reopened');
}
function confirmChange(title,msg,action,accept){
 openDialog(title,`<p>${esc(msg)}</p><div class="tools"><button id="cancel">Cancel</button><button id="ok" class="primary">${esc(action)}</button></div>`);
 $('cancel').onclick=closeDialog;$('ok').onclick=accept;
}
function menu(p){
 openDialog('Post details',`<div>${preview(p)}</div><div class="pair"><button id="editOne">Edit post</button><button id="dupe">Duplicate</button><button id="copyOne">Copy caption</button><button id="finish">${p.status==='Done'?'Reopen':'Mark done'}</button></div><button id="del" class="danger">Delete post</button>`);
 $('editOne').onclick=()=>editor(p);$('copyOne').onclick=()=>copyCaption(p);
 $('dupe').onclick=()=>editor({...p,id:undefined,status:'Draft'});$('finish').onclick=()=>toggle(p);
 $('del').onclick=()=>confirmChange('Delete post?','This removes the post from this device. The change will reach other devices on your next sync.','Delete',()=>setPosts(state.posts.filter(v=>v.id!==p.id),'Post deleted'));
}
const options=(list,sel)=>list.map(o=>`<option ${o===sel?'selected':''}>${o}</option>`).join('');
function editor(p={}){
 let art=p.art||'none',image=p.image||'';
 const at=p.at?P.local(p.at):(date||(P.monday(today())===week?today():week))+'T10:00';
 openDialog(p.id?'Edit post':'New post',`<form id="postForm"><label class="field">Caption<textarea id="body" rows="4" placeholder="What would you like to share?" maxlength="2200" required>${esc(p.text||'')}</textarea></label>
 <div class="pair"><label class="field">Channel<select id="channel">${options(P.channels,p.channel)}</select></label><label class="field">Status<select id="status">${options(P.states,p.status||'Draft')}</select></label></div>
 <label class="field">Date and time<input id="at" type="datetime-local" value="${at}" required><small>${esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'Local time')} · For planning only. You publish manually.</small></label>
 <div class="field">Cover<div id="swatches" class="swatches"></div><input hidden type="file" id="image" accept="image/jpeg,image/png,image/webp"><small>Choose a cover or upload a JPEG, PNG or WebP up to 73 KB.</small></div>
 <div class="tools"><button type="button" id="cancel">Cancel</button><button id="save" class="primary">Save post</button></div></form>`);
 function swatches(){
  $('swatches').innerHTML=P.arts.map(a=>`<button type="button" aria-label="Cover ${a}" data-art="${a}" class="${!image&&art===a?'pick':''}">${covers[a]?'<img src="'+covers[a]+'" alt="">':icon('x')}</button>`).join('')+`<button id="chooseFile" aria-label="Upload cover" type="button" class="${image?'pick':''}">${image?'<img src="'+esc(image)+'" alt="">':icon('photo')}</button>`;
  $('chooseFile').onclick=()=>$('image').click();
 }
 swatches();
 $('swatches').onclick=e=>{const a=e.target.closest('button')?.dataset.art;if(a){art=a;image='';$('image').value='';swatches()}};
 $('image').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>74700)return fail(Error('Choose a supported image up to 73 KB.'));
  const r=new FileReader();$('save').disabled=true;
  r.onload=()=>{if(!$('swatches'))return;image=r.result;art='none';swatches();$('warning').textContent='';$('save').disabled=false};
  r.onerror=()=>{if($('save'))$('save').disabled=false;fail(Error('Could not load this file.'))};r.readAsDataURL(f);
 };
 $('cancel').onclick=closeDialog;
 $('postForm').onsubmit=e=>{
  e.preventDefault();
  try{
   const post=P.normalize({id:p.id,text:$('body').value,dateTime:$('at').value,channel:$('channel').value,status:$('status').value,art,image});
   setPosts([...state.posts.filter(v=>v.id!==post.id),post],'Post saved on this device',post);
  }catch(e){fail(e)}
 };
}
