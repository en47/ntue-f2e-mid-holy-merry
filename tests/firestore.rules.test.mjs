import { before, after, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, collection, collectionGroup, setDoc, getDoc, getDocs, updateDoc, deleteDoc,
  writeBatch, query, where, orderBy, limit, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

const projectId='demo-holy-merry';
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Run via npm run test:firebase; no production tests allowed');
setLogLevel('silent');let env;
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});});
beforeEach(()=>env.clearFirestore());after(()=>env?.cleanup());
const visitor=uid=>env.authenticatedContext(uid,{firebase:{sign_in_provider:'anonymous'}}).firestore();
const moderator=()=>env.authenticatedContext('moderator',{admin:true,firebase:{sign_in_provider:'password'}}).firestore();
const ref=(db,uid='alice',id='letter')=>doc(db,'users',uid,'wishes',id);
const pub=db=>doc(db,'publicWishes','letter');
const letter=(extra={})=>({nickname:'小雪',content:'願大家平安。',visibility:'public',status:'pending',createdAt:serverTimestamp(),...extra});
async function create(extra={}){await setDoc(ref(visitor('alice')),letter(extra));}
async function approve(db=moderator(),changes={}){
  const s=(await getDoc(ref(db))).data(),batch=writeBatch(db);
  batch.update(ref(db),{status:'approved',reviewedAt:serverTimestamp(),reviewedBy:'moderator'});
  batch.set(pub(db),{ownerUid:'alice',nickname:s.nickname,content:s.content,createdAt:s.createdAt,publishedAt:serverTimestamp(),randomKey:.5,...changes});
  return batch.commit();
}
test('anonymous owner creates pending wish and reads own latest',async()=>{
  const db=visitor('alice');await assertSucceeds(setDoc(ref(db),letter()));
  await assertSucceeds(getDoc(ref(db)));
  await assertSucceeds(getDocs(query(collection(db,'users','alice','wishes'),orderBy('createdAt','desc'),limit(1))));
});
test('signed-out reads and writes are denied',async()=>{
  await create();const db=env.unauthenticatedContext().firestore();
  await assertFails(getDoc(ref(db)));await assertFails(setDoc(ref(db),letter()));await assertFails(getDocs(query(collection(db,'publicWishes'),limit(10))));
});
test('another visitor cannot read pending or private originals',async()=>{
  await create({visibility:'private'});const db=visitor('bob');
  await assertFails(getDoc(ref(db)));await assertFails(getDocs(query(collection(db,'users','alice','wishes'),limit(10))));
});
test('owner cannot impersonate another UID, add privileged fields or self-approve',async()=>{
  const db=visitor('bob');await assertFails(setDoc(ref(db),letter()));
  for(const extra of [{status:'approved'},{ownerUid:'bob'},{admin:true},{reviewedBy:'bob'}])await assertFails(setDoc(ref(db,'bob'),letter(extra)));
});
test('field types, size, whitespace and server time are enforced',async()=>{
  const db=visitor('alice');
  for(const extra of [{nickname:''},{nickname:'   '},{nickname:'a'.repeat(21)},{content:'\n\t  '},{content:'a'.repeat(301)},{content:42},{visibility:'everyone'},{createdAt:Timestamp.fromMillis(1)}])await assertFails(setDoc(ref(db),letter(extra)));
});
test('email/password visitors and anonymous users with an admin flag cannot moderate',async()=>{
  await create();const password=env.authenticatedContext('alice',{firebase:{sign_in_provider:'password'}}).firestore();
  await assertFails(setDoc(ref(password,'alice','new'),letter()));
  const fake=env.authenticatedContext('fake',{admin:true,firebase:{sign_in_provider:'anonymous'}}).firestore();
  await assertFails(getDoc(ref(fake)));
});
test('owners cannot edit/delete submitted letters or change moderation state',async()=>{
  await create();const db=visitor('alice');
  await assertFails(updateDoc(ref(db),{content:'changed'}));await assertFails(updateDoc(ref(db),{status:'approved'}));await assertFails(deleteDoc(ref(db)));
});
test('unbounded and excessive private queries are denied',async()=>{
  await create();const db=visitor('alice'),c=collection(db,'users','alice','wishes');
  await assertFails(getDocs(c));await assertFails(getDocs(query(c,limit(61))));
});
test('only admin can query moderation collection group, within 50 documents',async()=>{
  await create();const q=db=>query(collectionGroup(db,'wishes'),where('status','==','pending'),orderBy('createdAt'),limit(50));
  await assertFails(getDocs(q(visitor('bob'))));await assertSucceeds(getDocs(q(moderator())));
  await assertFails(getDocs(query(collectionGroup(moderator(),'wishes'),limit(51))));
});
test('ordinary users cannot create public copies or grant themselves admin',async()=>{
  await create();const db=visitor('alice');await assertFails(setDoc(pub(db),{ownerUid:'alice'}));
  await assertFails(setDoc(doc(db,'users','alice'),{admin:true}));await assertFails(setDoc(doc(db,'admins','alice'),{admin:true}));
});
test('approval without a matching public copy is denied even for admin',async()=>{
  await create();const db=moderator();await assertFails(updateDoc(ref(db),{status:'approved',reviewedAt:serverTimestamp(),reviewedBy:'moderator'}));
});
test('publishing a pending source directly is denied',async()=>{
  await create();const db=moderator(),s=(await getDoc(ref(db))).data();
  await assertFails(setDoc(pub(db),{ownerUid:'alice',nickname:s.nickname,content:s.content,createdAt:s.createdAt,publishedAt:serverTimestamp(),randomKey:.5}));
});
test('private wishes can never be published, including by admin',async()=>{
  await create({visibility:'private'});await assertFails(approve());
});
test('admin cannot alter original text, forge a public copy or expose extra fields',async()=>{
  await create();const db=moderator();await assertFails(updateDoc(ref(db),{content:'changed',status:'rejected',reviewedAt:serverTimestamp(),reviewedBy:'moderator'}));
  for(const change of [{content:'changed'},{ownerUid:'bob'},{reviewNotes:'private note'},{randomKey:2}])await assertFails(approve(db,change));
});
test('atomic approval publishes only approved public text; original remains private',async()=>{
  await create();await assertSucceeds(approve());const db=visitor('bob');
  await assertSucceeds(getDoc(pub(db)));await assertFails(getDoc(ref(db)));
  await assertSucceeds(getDocs(query(collection(db,'publicWishes'),orderBy('randomKey'),limit(10))));
  await assertFails(getDocs(collection(db,'publicWishes')));await assertFails(getDocs(query(collection(db,'publicWishes'),limit(31))));
});
test('withdrawal must remove public copy atomically',async()=>{
  await create();await approve();const db=moderator();
  await assertFails(updateDoc(ref(db),{status:'rejected',reviewedAt:serverTimestamp(),reviewedBy:'moderator'}));
  await assertFails(deleteDoc(pub(db)));
  const batch=writeBatch(db);batch.update(ref(db),{status:'rejected',reviewedAt:serverTimestamp(),reviewedBy:'moderator'});batch.delete(pub(db));await assertSucceeds(batch.commit());
  await assertFails(getDoc(ref(visitor('bob'))));
  const result=await getDocs(query(collection(visitor('bob'),'publicWishes'),limit(10)));if(!result.empty)throw Error('Rejected wish leaked');
});
test('pending private wish can be rejected without publication',async()=>{
  await create({visibility:'private'});const db=moderator();
  await assertSucceeds(updateDoc(ref(db),{status:'rejected',reviewedAt:serverTimestamp(),reviewedBy:'moderator'}));
  await assertFails(getDoc(ref(visitor('bob'))));await assertSucceeds(getDoc(ref(visitor('alice'))));
});
// 2026-12-06 Google 登入與聖誕老人回信（docs/LOGIN-REPLY.md）。
const google=uid=>env.authenticatedContext(uid,{firebase:{sign_in_provider:'google.com'}}).firestore();
const reply=(extra={})=>({reply:'親愛的小雪：收到你的信了。',repliedAt:serverTimestamp(),repliedBy:'moderator',replyRead:false,...extra});
test('a visitor upgraded to Google writes and reads their own letters like an anonymous one',async()=>{
  const db=google('alice');await assertSucceeds(setDoc(ref(db),letter()));
  await assertSucceeds(getDocs(query(collection(db,'users','alice','wishes'),orderBy('createdAt','desc'),limit(60))));
  await assertFails(setDoc(ref(google('bob')),letter()));
});
test('only an admin writes Santa\'s reply, on the private original, unread, without touching the letter',async()=>{
  await create();
  for(const db of [visitor('alice'),google('alice'),visitor('bob')])await assertFails(updateDoc(ref(db),reply()));
  const m=moderator();
  for(const extra of [{reply:''},{reply:'  \n '},{reply:'a'.repeat(601)},{reply:42},{repliedBy:'someone'},{replyRead:true},{repliedAt:Timestamp.fromMillis(1)},{content:'changed'},{status:'approved'}])await assertFails(updateDoc(ref(m),reply(extra)));
  await assertSucceeds(updateDoc(ref(m),reply()));
  await assertSucceeds(updateDoc(ref(m),reply({reply:'再寫一次也可以，又變成未讀。'})));
});
test('the owner alone reads the reply and may only mark it read',async()=>{
  await create();await updateDoc(ref(moderator()),reply());
  await assertFails(getDoc(ref(visitor('bob'))));
  const db=visitor('alice');await assertSucceeds(getDoc(ref(db)));
  for(const change of [{replyRead:false},{reply:'我自己改'},{replyRead:true,content:'changed'},{replyRead:true,repliedBy:'alice'}])await assertFails(updateDoc(ref(db),change));
  await assertSucceeds(updateDoc(ref(db),{replyRead:true}));
  await assertFails(updateDoc(ref(visitor('bob')),{replyRead:true}));
});
test('a letter without a reply cannot be marked read, and moderation still works beside replies',async()=>{
  await create();await assertFails(updateDoc(ref(visitor('alice')),{replyRead:true}));
  await updateDoc(ref(moderator()),reply());await assertSucceeds(approve());
});
test('a visitor keeps only an avatar name in their own profile, and nobody else reads or writes it',async()=>{
  const me=google('alice'),profile=db=>doc(db,'users','alice');
  await assertSucceeds(setDoc(profile(me),{avatar:'reindeer'}));await assertSucceeds(getDoc(profile(me)));
  await assertSucceeds(setDoc(profile(visitor('alice')),{avatar:'elf'}));
  for(const data of [{avatar:'dragon'},{avatar:'elf',email:'a@b.c'},{avatar:42}])await assertFails(setDoc(profile(me),data));
  await assertFails(getDoc(profile(google('bob'))));await assertFails(setDoc(profile(google('bob')),{avatar:'elf'}));
  await assertFails(getDoc(profile(moderator())));await assertFails(deleteDoc(profile(me)));
});
// 2026-12-10 管理員也可以用 Google 登入（帳號仍要有伺服器發的 admin 標記；docs/ADMIN-REACT.md）。
test('a Google account with the admin claim moderates; without the claim, or anonymous with it, it cannot',async()=>{
  await create();const q=db=>query(collectionGroup(db,'wishes'),where('status','==','pending'),orderBy('createdAt'),limit(50));
  const googleAdmin=env.authenticatedContext('santa',{admin:true,firebase:{sign_in_provider:'google.com'}}).firestore();
  await assertSucceeds(getDocs(q(googleAdmin)));await assertSucceeds(updateDoc(ref(googleAdmin),reply({repliedBy:'santa'})));
  await assertFails(getDocs(q(google('bob'))));await assertFails(updateDoc(ref(google('bob')),reply()));
  const fake=env.authenticatedContext('fake',{admin:true,firebase:{sign_in_provider:'anonymous'}}).firestore();
  await assertFails(getDocs(q(fake)));
});

// The coloring workshop's works kept with the account (js/services/works-cloud-core.js).
const work=(extra={})=>({item:'tree',fills:Array(24).fill('#fbf3e1'),stickers:[{kind:'star',x:10,y:20,turn:5}],finished:true,at:1765700000000,...extra});
test('a visitor keeps, reads, lists (bounded) and lets go of their own works',async()=>{
  const db=google('alice'),it=doc(db,'users','alice','works','mj3k2-abc');
  await assertSucceeds(setDoc(it,work()));await assertSucceeds(getDoc(it));
  await assertSucceeds(getDocs(query(collection(db,'users','alice','works'),limit(24))));
  await assertFails(getDocs(query(collection(db,'users','alice','works'),limit(25))));
  await assertFails(getDocs(collection(db,'users','alice','works')));
  await assertSucceeds(setDoc(it,work({finished:false,at:1765700001000})));
  await assertSucceeds(deleteDoc(it));
});
test('nobody else reads or writes a visitor\'s works, nor an admin session as a visitor',async()=>{
  await setDoc(doc(google('alice'),'users','alice','works','mine'),work());
  for(const db of [google('bob'),env.unauthenticatedContext().firestore()]){
    await assertFails(getDoc(doc(db,'users','alice','works','mine')));await assertFails(setDoc(doc(db,'users','alice','works','theirs'),work()));
    await assertFails(deleteDoc(doc(db,'users','alice','works','mine')));
  }
  await assertFails(setDoc(doc(moderator(),'users','moderator','works','w'),work()));
});
test('a work must be in the shape the page saves',async()=>{
  const db=google('alice'),at=id=>doc(db,'users','alice','works',id);
  for(const bad of [{item:'pony'},{fills:[]},{fills:Array(61).fill('#ffffff')},{stickers:Array(13).fill({kind:'star',x:1,y:1,turn:0})},{finished:'yes'},{at:'today'},{picture:'data:image/png;base64,'}])await assertFails(setDoc(at('w1'),work(bad)));
  await assertFails(setDoc(at('NOT_A_KEY!'),work()));
  await assertSucceeds(setDoc(at('w1'),work()));
});

// Santa's village story kept with the account (js/services/cabin-cloud-core.js, 12/17).
const story=(extra={})=>({record:'{"story":{"opened":true}}',found:'["mailbox"]',score:1040,at:1765900000000,...extra});
test('a visitor keeps, reads and lets go of their own village story, in one document',async()=>{
  const db=google('alice'),it=doc(db,'users','alice','cabin','progress');
  await assertSucceeds(setDoc(it,story()));await assertSucceeds(getDoc(it));await assertSucceeds(setDoc(it,story({score:2080,at:1765900001000})));
  await assertFails(setDoc(doc(db,'users','alice','cabin','another'),story()));
  await assertSucceeds(deleteDoc(it));
});
test('nobody else reads or writes a visitor\'s village story, nor an admin session as a visitor; it keeps its shape',async()=>{
  await setDoc(doc(google('alice'),'users','alice','cabin','progress'),story());
  for(const db of [google('bob'),env.unauthenticatedContext().firestore()]){
    await assertFails(getDoc(doc(db,'users','alice','cabin','progress')));await assertFails(setDoc(doc(db,'users','alice','cabin','progress'),story()));await assertFails(deleteDoc(doc(db,'users','alice','cabin','progress')));
  }
  await assertFails(setDoc(doc(moderator(),'users','moderator','cabin','progress'),story()));
  const it=doc(google('alice'),'users','alice','cabin','progress');
  for(const bad of [{record:''},{record:'x'.repeat(30001)},{found:'x'.repeat(401)},{score:'far'},{at:'now'},{email:'a@b.c'}])await assertFails(setDoc(it,story(bad)));
});

