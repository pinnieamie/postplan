const paths={
  prev:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',plus:'M12 5v14M5 12h14',
  cloud:'M7 18h11a4 4 0 0 0 0-8 6.5 6.5 0 0 0-12.7.5A4 4 0 0 0 7 18Z',
  folder:'M3 19V5h7l2 3h9v11Z M3 10h18',check:'m4 12 5 5L20 6',
  copy:'M9 8h11v13H9zM15 5V3H4v13h2',x:'M6 6l12 12M6 18 18 6',
  edit:'M4 16 16 4l4 4L8 20H4zM13 7l4 4',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  menu:'M5 12h.7M12 12h.7M19 12h.7',photo:'M3 4h18v16H3zM3 17l5-6 4 4 3-3 6 6M15 8h1',
  cal:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16'
};
function icon(name){
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='menu'?3:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
function channelIcon(name){
  const marks={
    Instagram:'<rect x="1" y="1" width="20" height="20" rx="6" fill="#c83c73"/><g fill="none" stroke="#fff" stroke-width="1.6"><rect x="5" y="5" width="12" height="12" rx="3.5"/><circle cx="11" cy="11" r="3"/></g><circle cx="15" cy="7.5" r="1" fill="white"/>',
    LinkedIn:'<rect x="1" y="1" width="20" height="20" rx="4" fill="#186cb1"/><path fill="white" d="M5 9h2.5v8H5zM9 9h2.5v1.2q.8-1.5 2.7-1.5Q17 8.7 17 12v5h-2.6v-4.5q0-1.6-1.3-1.6t-1.5 1.6V17H9z"/><circle cx="6.25" cy="6" r="1.5" fill="white"/>',
    Facebook:'<circle cx="11" cy="11" r="10" fill="#2568dc"/><path d="M13 21v-8h2.5l.4-3H13V8q0-1.5 1.5-1.5H16V4h-2q-4 0-4 4v2H8v3h2v8z" fill="#fff"/>',
    Other:'<circle cx="11" cy="11" r="9" stroke="#52685c" stroke-width="2" fill="none"/><path d="M2 11h18M11 2q-9 9 0 18 9-9 0-18" stroke="#52685c" stroke-width="1.8" fill="none"/>'
  };
  return `<svg viewBox="0 0 22 22" width="18" height="18" aria-hidden="true">${marks[name]}</svg>`;
}
// Four self-contained paper cut-out covers. Only fixed drawings are turned into SVGs.
const covers=(()=>{
 const plant=`<path d="M15 400Q-3 216 90 85L78 82Q-14 193 -25 400Z" fill="#163f37"/>
 <g fill="#19534a"><path d="M82 92Q113 5 240 48Q174 41 82 92M78 87Q218 57 220 162Q147 87 78 87M78 90Q142 107 140 239Q117 175 78 90M90 88Q48 15-55 55Q8 60 90 88M83 90Q3 52-33 194Q22 109 83 90M86 90Q103-7 42-48Q86 11 86 90"/></g>`;
 const coast=`<rect width="600" height="400" fill="#ffcb99"/><circle cx="343" cy="137" r="72" fill="#ffefa9"/>
 <path fill="#ba7061" d="M600 69Q508 75 492 134T385 200H600"/><path fill="#e49877" d="M0 108Q162 101 169 166Q178 189 277 195H0"/>
 <rect y="194" width="600" height="210" fill="#267979"/><path fill="#65b5ad" d="M0 217Q100 180 300 231T600 200v200H0"/>
 <path fill="#e5e4b5" d="M308 211q33 5 88 0-41-6-88 0M246 240q88-6 120 2-71 5-120-2M145 287q61-10 124-5-25 10-124 5M295 315q22-6 81 0-24 8-81 0"/>
 <path d="M230 237l26-61 2 61M263 200l20 37h-20" fill="#fff9e9"/><path d="M225 241h64l-9 8h-46Z" fill="#713f36"/>
 <path d="M600 134H485V305H325v95H600Z" fill="#fbf0d7"/><path d="M485 150a58 56 0 1 1 115 0z" fill="#df6548"/><path fill="#dc8b68" d="M485 170h-47v134h47zM438 273l-66 27h113v-27"/>
 <path fill="#165451" d="M514 304v-92a28 30 0 1 1 56 0v92Z"/><path fill="#ec956e" d="M480 306h120v100H235v-20h38v-20h38v-20h38v-20h38v-20z"/>
 <path fill="#ca6341" d="M0 375q144-50 254 25H0"/><g transform="translate(60 0)">${plant}</g><g fill="none" stroke="#603e31" stroke-width="3"><path d="M381 60l11 6 12-8M354 82l8 5 10-6"/></g>`;
 const hills=`<rect width="600" height="400" fill="#ffdeba"/><circle cx="428" cy="108" r="67" fill="#f77d4b"/><path fill="#b48279" d="M0 247L170 40l96 129 40-43 117 141 177-144v277H0Z"/><path fill="#fff4d1" d="M115 108l55-68 63 85-53-26-14 22-7-24z"/>
 <path fill="#789c78" d="M0 149Q181 272 314 221T600 151v249H0Z"/><path fill="#e5bd5e" d="M0 310Q58 263 313 252T600 229v171H0Z"/><path fill="#367864" d="M600 200Q470 210 358 273T0 311v89h600Z"/>
 <path fill="#f6e6c1" d="M220 400q180-31 61-69t69-80q-145 32-44 61t-10 88Z"/><g fill="#164644">${[38,80,116,500,545,575].map((x,i)=>`<path transform="translate(${x} ${280+(i%3)*28})" d="M0 -130l-30 90h11l-23 65h84L20-40h10Z"/>`).join('')}</g>`;
 const citrus=`<rect width="600" height="400" fill="#ffe7b4"/><path fill="#fd9263" d="M0 0h175L32 400H0ZM600 400V0H480L344 400Z"/><g transform="translate(281 205)"><circle r="172" fill="#f9f5dc"/><circle r="142" fill="#feac32"/>${Array.from({length:9},(_,i)=>`<path transform="rotate(${i*40})" d="M0 0V138" stroke="#fff4ce" stroke-width="7"/>`).join('')}<circle r="18" fill="#fff4cd"/></g><path fill="#145945" d="M105 80Q210-45 317 80Q185 180 105 80M354 333q60-113 198-100-24 114-198 100"/><circle fill="#ff6c32" cx="108" cy="306" r="83"/>`;
 const studio=`<rect width="600" height="400" fill="#e6d6bb"/><rect x="62" y="25" width="300" height="276" fill="#fcf7dd"/><circle cx="211" cy="145" r="94" fill="#d3603c"/><path fill="#334e5c" d="M87 275l98-174 91 174z"/><rect y="284" width="600" height="116" fill="#af673c"/><path fill="#8c452a" d="M0 400l480-116H185L0 304"/><path fill="none" stroke="#345448" stroke-width="8" d="M465 235q-15-141-94-183M459 234q50-152 107-180"/><g fill="#215446"><ellipse cx="395" cy="72" rx="75" ry="28" transform="rotate(39 395 72)"/><ellipse cx="518" cy="120" rx="90" ry="26" transform="rotate(-40 518 120)"/><ellipse cx="410" cy="158" rx="70" ry="23" transform="rotate(22 410 158)"/></g><path fill="#f3b451" d="M415 196h92l-11 34q82 66-4 108h-62q-88-41-4-108z"/><path fill="#f5e8cd" d="M146 330h186l-66 48H74Z"/>`;
 return Object.fromEntries(Object.entries({coast,citrus,hills,studio}).map(([k,v])=>[k,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400">'+v+'</svg>')]));
})();
