const assert=require('node:assert/strict');
const test=require('node:test');
const P=require('../web/model.js');
const legacy=[{text:'Morning post',dateTime:'2026-12-26T08:30',image:null},
 {text:'เย็นนี้',dateTime:'2026-12-27T18:15',image:null}];
test('original capstone data format',()=>{
 const {posts}=P.prepare([],legacy);
 assert.equal(posts.length,2);assert.equal(posts[1].text,'เย็นนี้');
 assert.equal(P.local(posts[0].at),legacy[0].dateTime);
});
test('reimport does not duplicate a post',()=>{
 const {posts}=P.prepare([],legacy);
 assert.equal(P.prepare(posts,legacy).skipped,2);
 assert.equal(P.prepare(posts,{posts}).skipped,2);
});
test('different drafts with a shared ID survive a merge',()=>{
 const original=P.prepare([],legacy).posts;
 const result=P.prepare(original,[{...original[0],text:'New copy'}]);
 assert.equal(result.posts.length,3);
 assert.notEqual(result.posts[2].id,result.posts[0].id);
});
test('invalid input never partially imports',()=>{
 const posts=[];assert.throws(()=>P.prepare(posts,[...legacy,{text:'',dateTime:''}]));
 assert.equal(posts.length,0);
});
test('reject bad dates and unsafe images',()=>{
 for(const dateTime of ['2025-02-29T09:00','2026-01-01T25:30','some day'])assert.throws(()=>P.normalize({text:'test',dateTime}));
 assert.throws(()=>P.normalize({...legacy[0],image:'https://example.invalid/cover'}));
});
test('December to January navigation',()=>{
 assert.equal(P.monday('2027-01-01'),'2026-12-28');
 assert.equal(P.move('2026-12-31',1),'2027-01-01');
});
test('storage limits',()=>{
 assert.throws(()=>P.validate(new Array(101).fill(legacy[0])));
 assert.throws(()=>P.normalize({...legacy[0],text:'a'.repeat(2201)}));
});
test('sample posts round-trip',()=>{
 const src=P.examples('2026-12-26');assert.deepEqual(P.validate(JSON.parse(JSON.stringify(src))),src);
});

for (const [field,value] of [['status','Done'],['art','studio']]) {
  test('a backup with a different '+field+' keeps both versions and imports only once',()=>{
    const original=P.normalize({...legacy[0],id:'entry',status:'Draft',art:'coast'});
    const revised={...original,[field]:value};
    const backup={format:'postplan-1',posts:[revised]};
    const result=P.prepare([original],backup);
    assert.equal(result.added.length,1);
    assert.equal(result.posts.length,2);
    assert.notEqual(result.posts[1].id,original.id);
    assert.deepEqual(result.posts[0],original);
    assert.deepEqual({...result.posts[1],id:original.id},revised);
    const again=P.prepare(result.posts,backup);
    assert.deepEqual(again.posts,result.posts);
    assert.equal(again.skipped,1);
  });
}
test('a repeated legacy import preserves local status and cover without a second copy',()=>{
  const edited=P.normalize({...legacy[0],status:'Done',art:'hills'});
  const result=P.prepare([edited],[legacy[0]]);
  assert.equal(result.skipped,1);
  assert.deepEqual(result.posts,[edited]);
});
