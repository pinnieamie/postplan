// Shared, DOM-free rules for the scheduler and import preview.
const Planner = (() => {
  const channels = ['Instagram','LinkedIn','Facebook','Other'];
  const states = ['Scheduled','Draft','Done'];
  const arts = ['coast','hills','citrus','studio','none'];
  const key = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  const day = s => new Date(s+'T12:00:00');
  function move(s,n) {
    const d = day(s); d.setDate(d.getDate()+n); return key(d);
  }
  const monday = s => move(s,-((day(s).getDay()+6)%7));
  const local = iso => {
    const d=new Date(iso);
    return key(d)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  };
  function stamp(s) {
    if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)?$/.test(s))throw Error('Use a date and time, such as 2026-12-30T09:15.');
    const date=new Date(s);
    if(!Number.isFinite(+date)||key(day(s.slice(0,10)))!==s.slice(0,10)||+s.slice(11,13)>23||
       (!/(Z|[+-]\d\d:\d\d)$/.test(s)&&local(date)!==s.slice(0,16)))throw Error('Check the date and time.');
    return date.toISOString();
  }
  function normalize(raw) {
    if(!raw||typeof raw.text!=='string'||!raw.text.trim()||raw.text.length>2200)throw Error('Each post needs a caption of 1–2,200 characters.');
    const image=raw.image??'';
    if(typeof image!=='string'||image.length>100000||(image&&!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)))
      throw Error('Use a JPEG, PNG or WebP smaller than 73 KB.');
    const p={id:raw.id??crypto.randomUUID(),text:raw.text.trim(),at:stamp(raw.at??raw.dateTime),
      status:raw.status??'Scheduled',channel:raw.channel??'Other',image,art:raw.art??'none'};
    if(typeof p.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(p.id)||!states.includes(p.status)||!channels.includes(p.channel)||!arts.includes(p.art))throw Error('Invalid ID, status, channel or artwork.');
    return p;
  }
  function validate(posts) {
    if(!Array.isArray(posts)||posts.length>100)throw Error('This workspace supports up to 100 posts.');
    const clean=posts.map(normalize);
    if(new Set(clean.map(p=>p.id)).size!==clean.length)throw Error('Post IDs must be unique.');
    if(new TextEncoder().encode(JSON.stringify(clean)).length>244000)throw Error('This workspace is full. Export a backup and remove large images.');
    return clean;
  }
  function prepare(current,raw) {
    const input=Array.isArray(raw)?raw:raw?.posts;
    if(!Array.isArray(input)||!input.length||input.length>100)throw Error('Choose a JSON file with 1–100 posts.');
    const merged=current.slice(), ids=new Set(current.map(p=>p.id));
    input.forEach((rawPost,i)=>{
      let post;
      try { post=normalize(rawPost); } catch(e){throw Error('Post '+(i+1)+'. '+e.message)}
      // Older exports lack status and artwork. Compare only the details they supply.
      const duplicate=merged.some(saved=>
        saved.text===post.text && saved.at===post.at &&
        saved.channel===post.channel && saved.image===post.image &&
        (rawPost.status==null || saved.status===post.status) &&
        (rawPost.art==null || saved.art===post.art)
      );
      if(duplicate)return;
      if(ids.has(post.id))post.id=crypto.randomUUID();
      ids.add(post.id);
      merged.push(post);
    });
    const added=merged.slice(current.length);
    return {posts:validate(merged),added,skipped:input.length-added.length};
  }
  function examples(base) {
    return [
      [0,'09:30','Instagram','coast','A slow morning on the coast. Our new travel journal starts in a little seaside town, just as the first boats leave the harbour.'],
      [0,'14:00','LinkedIn','studio','Behind the scenes at the studio. How we turned a week of field notes into a print collection.'],
      [1,'10:15','Facebook','citrus','Fresh from the market. Three citrus recipes for a long weekend in the sun.'],
      [2,'17:00','Instagram','hills','Taking the scenic route through the hills. Save this trail for your next weekend away.'],
      [4,'08:30','LinkedIn','coast','The making of our latest city guide, from the very first sketch to the final proof.']
    ].map(([offset,time,channel,art,text],i)=>normalize({dateTime:move(base,offset)+'T'+time,channel,art,text,status:i===1||i===4?'Draft':'Scheduled',id:'sample-'+art+'-'+i}));
  }
  return {key,day,move,monday,local,channels,states,arts,normalize,validate,prepare,examples};
})();
if (typeof module!=='undefined')module.exports=Planner;
