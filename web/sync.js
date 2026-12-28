// Export is independent of the remote connection. Imported items never overwrite local records.
function backup(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:'postplan-1',posts:state.posts},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.download='postplan-'+today()+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function importPreview(raw){
 try{
   const result=P.prepare(state.posts,JSON.parse(raw));
   openDialog('Review import',`<p>${result.added.length} new posts, ${result.skipped} duplicates skipped. Your existing posts will stay in place.</p>
   <small>Dates without a time zone use this device’s local time.</small>
   ${result.added.slice(0,3).map(p=>'<div><strong>'+esc(p.text.slice(0,70))+'</strong><small>'+dateLabel(P.key(new Date(p.at)))+' · '+showTime(p)+'</small></div>').join('')}
   <div class="tools"><button id="cancel">Cancel</button><button id="doImport" class="primary" ${result.added.length?'':'disabled'}>Import posts</button></div>`);
   $('cancel').onclick=closeDialog;
   $('doImport').onclick=()=>setPosts(result.posts,'Imported '+result.added.length+' posts',result.added[0]);
 }catch(e){fail(e instanceof SyntaxError?Error('Invalid JSON. Nothing was imported.'):e)}
}
$('backup').onclick=()=>{
 let sameOrigin=false;
 try{sameOrigin=!!localStorage.getItem('posts')}catch{}
 openDialog('Files and migration',`<p>${state.posts.length} of 100 posts on this device. Download a backup before moving to a new browser.</p>
 <button id="download">Download JSON backup</button><hr>
 <strong>Import a schedule</strong><small>Use a Postplan backup or the original scheduler’s JSON export. This does not change the source file.</small>
 <input type="file" accept=".json,application/json" id="upload" aria-label="Import JSON">
 ${sameOrigin?'<button id="old">Review old browser drafts</button>':''}
 <button id="try">Try a sample migration</button>
 ${state.posts.some(p=>p.id.startsWith('sample-'))?'<button class="danger" id="clearSample">Remove sample posts</button>':''}`);
 $('download').onclick=backup;
 $('upload').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  if(f.size>1000000)return fail(Error('Please select a JSON file smaller than 1 MB.'));
  try{importPreview(await f.text())}catch{fail(Error('Unable to read the file.'))}
 };
 if(sameOrigin)$('old').onclick=()=>importPreview(localStorage.getItem('posts'));
 $('try').onclick=()=>importPreview(JSON.stringify([{text:'A first look at our new collection.',dateTime:today()+'T11:15',image:null},{text:'The studio is open this weekend.',dateTime:today()+'T16:45',image:null}]));
 if($('clearSample'))$('clearSample').onclick=()=>confirmChange('Remove samples?','Only the built-in sample posts will be removed from this device.','Remove samples',()=>setPosts(state.posts.filter(p=>!p.id.startsWith('sample-')),'Samples removed'));
};
const aws=RUNTIME.kind==='aws';
const authKey='postplan.session';
const isHosted=RUNTIME.kind!=='device';
const bytes64=buffer=>btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function login(){
 const secret=bytes64(crypto.getRandomValues(new Uint8Array(36))),nonce=crypto.randomUUID();
 const challenge=bytes64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)));
 sessionStorage.setItem('postplan.login',JSON.stringify({secret,nonce}));
 const query=new URLSearchParams({client_id:RUNTIME.client,redirect_uri:location.origin+'/',response_type:'code',scope:'openid',state:nonce,code_challenge_method:'S256',code_challenge:challenge});
 location.assign(RUNTIME.login+'/oauth2/authorize?'+query);
}
function logout(){
 sessionStorage.removeItem(authKey);
 const query=new URLSearchParams({client_id:RUNTIME.client,logout_uri:location.origin+'/'});
 location.assign(RUNTIME.login+'/logout?'+query);
}
async function callback(){
 const params=new URLSearchParams(location.search);
 if(!params.has('code')&&!params.has('error'))return;
 const request=JSON.parse(sessionStorage.getItem('postplan.login')||'null');
 sessionStorage.removeItem('postplan.login');history.replaceState(null,'','/');
 if(!request||!params.get('code')||request.nonce!==params.get('state'))throw Error('Sign-in was interrupted. Please try again.');
 const body=new URLSearchParams({client_id:RUNTIME.client,code:params.get('code'),code_verifier:request.secret,grant_type:'authorization_code',redirect_uri:location.origin+'/'});
 const r=await fetch(RUNTIME.login+'/oauth2/token',{method:'POST',body});
 if(!r.ok)throw Error('Please sign in again.');
 const j=await r.json(); if(!j.access_token)throw Error('Sign-in failed.');
 sessionStorage.setItem(authKey,j.access_token);
}
async function remote(payload){
 const headers={'X-Postplan':'1'};
 if(aws){
   const token=sessionStorage.getItem(authKey);
   if(!token)throw Error('Sign in to sync.');
   headers.Authorization='Bearer '+token;
 }
 if(payload)headers['Content-Type']='application/json';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const res=await fetch('/api/plan',{headers,method:payload?'PUT':'GET',cache:'no-store',body:payload?JSON.stringify(payload):undefined,signal:controller.signal});
  if(res.status===409)throw Error('A newer version exists. Download your backup and load the newest version first.');
  if(!res.ok)throw Error(res.status===401?'Sign in to sync.':res.status===413?'Plan too large. Export a backup and remove large images.':'Sync unavailable. Please retry.');
  const j=await res.json();
  if(!Number.isSafeInteger(j.rev)||j.rev<0||(!payload&&!j.owner))throw Error('Invalid sync response.');
  if(!payload){j.posts=P.validate(j.posts);if(owner&&owner!==j.owner)throw Error('Your account changed. Export and reload.')}
  return j;
 }finally{clearTimeout(timer)}
}
function syncDialog(){
 if(!isHosted){
  openDialog('Device storage','<p>This standalone copy stores posts in this browser. Use Files to move a backup to another device or open the connected version for sync.</p><button id="down">Download backup</button>');$('down').onclick=backup;return;
 }
 if(!owner){if(aws)login();else location.reload();return}
 openDialog('Sync your planner',`<p>${state.dirty?'Changes are saved on this device.':'Your local version is '+state.rev+'.'} Sync to save them to your ${aws?'AWS':RUNTIME.kind==='local'?'local test':'private'} workspace and check for newer posts.</p>
 <small>Sync includes sample posts. Remove them under Files if you prefer. An open tab can still save edits offline.</small>
 <button id="doSync" class="primary">Sync now</button><button id="down">Download local backup</button>${aws?'<button id="auth">Sign in again</button><button id="out">Sign out</button>':''}`);
 $('down').onclick=backup;
 if(aws){$('auth').onclick=login;$('out').onclick=logout}
 $('doSync').onclick=async()=>{
  if(saving)return;
  saving=true;$('doSync').disabled=true;$('doSync').textContent='Syncing…';
  const rev=state.rev,postRef=state.posts;
  try{
   const newer=await remote();
   if(postRef!==state.posts||!$('doSync'))return;
   if(state.dirty&&newer.rev!==rev){
     openDialog('Two versions found',`<p>Another device saved version ${newer.rev}. Your changes are still on this device. Download them before you load the newer version. You can import the backup later to merge posts.</p><button id="down">Download my changes</button><button id="load" disabled>Replace local copy with version ${newer.rev}</button><button id="later">Keep editing locally</button>`);
     $('down').onclick=()=>{backup();$('load').disabled=false};$('later').onclick=closeDialog;
     $('load').onclick=()=>{try{save({...newer,dirty:false});closeDialog();render();warn();notify('Loaded remote version')}catch(e){fail(e)}};
     return;
   }
   if(state.dirty){
     const receipt=await remote({owner,rev,posts:postRef});
     save({...state,rev:receipt.rev,dirty:state.posts!==postRef});
   }else save({...newer,dirty:false});
   warn();if($('doSync'))closeDialog();render();notify('Synced version '+state.rev);
  }catch(e){fail(e)}
  finally{saving=false;if($('doSync')){$('doSync').disabled=false;$('doSync').textContent='Retry sync'}}
 };
}
$('sync').onclick=syncDialog;
addEventListener('storage',e=>{if(e.key===localKey||e.key===null){tabChanged=true;warn('Changes in another tab detected. Export a backup if needed, then reload before editing.')}});
addEventListener('offline',()=>warn('Offline. Keep this tab open. Changes stay here until you sync.'));
addEventListener('online',()=>warn('Back online. Select Sync to check for changes.'));
async function init(){
 let other=null,err='';
 if(isHosted)try{
  if(aws)await callback();
  other=await remote();owner=other.owner;
 }catch(e){err=e.message}
 if(aws&&!owner){
  document.querySelector('main').innerHTML='<div class="empty"><h1>Sign in to your planner</h1><p>Open your private schedule with Amazon Cognito.</p><button class="primary" id="signin">Sign in</button></div>';
  $('backup').hidden=true;$('sync').hidden=true;$('signin').onclick=login;return;
 }
 localKey='postplan.v1.'+RUNTIME.kind+'.'+(owner||'device');
 let cached;
 try{cached=JSON.parse(localStorage.getItem(localKey)||'null');if(cached)cached.posts=P.validate(cached.posts)}
 catch{warn('The saved plan could not be opened. Check browser storage before editing.');tabChanged=true}
 if(cached&&(cached.dirty||!other||cached.rev>=other.rev)){state=cached;if(other&&cached.rev!==other.rev)warn('A newer server version is available. Sync to compare.')}
 else if(other?.rev)state={posts:other.posts,rev:other.rev,dirty:false};
 else state={posts:P.examples(today()),rev:0,dirty:true};
 try{save(state)}catch(e){warn(e.message)}
 if(err)warn('Device-only preview. Open the signed-in planner to sync. Files lets you export these posts.');
 if(owner&&state.rev&&!state.posts.some(p=>P.monday(P.key(new Date(p.at)))===week))filter='All posts';
 render();
}
init().catch(fail);
