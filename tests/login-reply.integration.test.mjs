// Google 登入（匿名升級、已有帳號時切換、登出）與我的信箱、管理員回信，用真的 SDK 跑模擬器（docs/LOGIN-REPLY.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as appSdk from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as dbSdk from 'firebase/firestore';
import { initializeApp as initializeAdmin, deleteApp as deleteAdmin } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { createFirebaseClients } from '../js/services/firebase-client-core.js';
import { createWishRepository } from '../js/services/wish-repository-core.js';
import { createAccount } from '../js/services/account-core.js';
const projectId='demo-holy-merry';
if(!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST)throw Error('Both emulators required; never run against production');
const sdk={...appSdk,...authSdk,...dbSdk};
// The Auth emulator takes an unsigned Google ID token as a credential.
const googleCredential=sub=>authSdk.GoogleAuthProvider.credential(JSON.stringify({sub,email:`${sub}@example.test`,email_verified:true,name:'小雪'}));
const emulator={host:'127.0.0.1',authPort:9099,firestorePort:8080};
let device=0;
const newDevice=()=>createFirebaseClients(sdk,{apiKey:'emulator-only-key',projectId},'(default)',emulator,`device-${++device}`);

test('Google login keeps the anonymous letters, Santa replies, the mailbox shows it and marks it read; another device switches over; signing out starts fresh',async()=>{
  const env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});
  await env.clearFirestore();dbSdk.setLogLevel('silent');
  const admin=initializeAdmin({projectId},'emulator-admin-login-reply');
  try{
    // A first device: write anonymously, then sign in with Google: same ID, the letter still there.
    const phone=newDevice(),account=createAccount(sdk,phone.getVisitor,{agent:'node'});
    const a=await phone.getVisitor(),uid=a.auth.currentUser.uid,repo=createWishRepository(sdk,a);
    const sent=await repo.submitWish(repo.draft({nickname:'小雪',content:'想要一場大雪。',visibility:'private'}));
    assert.equal((await account.current()).kind,'anonymous');
    const upgraded=await account.signIn({credential:googleCredential('snow-1')});
    assert.equal(upgraded.ok,true);assert.equal(upgraded.kind,'google');assert.equal(upgraded.uid,uid,'the anonymous ID is kept');
    assert.equal(upgraded.name,'小雪');assert.ok(!('email' in upgraded),'no email is handed to the page');
    const second=await repo.submitWish(repo.draft({nickname:'小雪',content:'登入以後再寫一封。',visibility:'public'}));
    let mine=await repo.myWishes();assert.deepEqual(mine.map(w=>w.id),[second.id,sent.id]);assert.ok(mine.every(w=>!('reply' in w)));
    // Santa replies from the admin page.
    const desk=newDevice(),m=await desk.getClient('admin');
    await authSdk.createUserWithEmailAndPassword(m.auth,`moderator-${Date.now()}@example.test`,'Emulator-only-password-123');
    await adminAuth(admin).setCustomUserClaims(m.auth.currentUser.uid,{admin:true});await m.auth.currentUser.getIdToken(true);
    const modRepo=createWishRepository(sdk,m);
    await assert.rejects(repo.replyToWish(uid,sent.id,'我自己回自己'),e=>e.code==='permission-denied');
    await assert.rejects(modRepo.replyToWish(uid,sent.id,'   '),/Invalid reply/);
    await modRepo.replyToWish(uid,sent.id,'親愛的小雪：今年會下大雪的。—— 聖誕老人');
    mine=await repo.myWishes();const answered=mine.find(w=>w.id===sent.id);
    assert.equal(answered.reply,'親愛的小雪：今年會下大雪的。—— 聖誕老人');assert.equal(answered.replyRead,false);assert.ok(answered.repliedAt);
    await repo.markReplyRead(sent.id);assert.equal((await repo.myWishes()).find(w=>w.id===sent.id).replyRead,true);
    await assert.rejects(repo.markReplyRead(second.id),e=>e.code==='permission-denied','no reply yet');
    // A second device: an anonymous letter, then the same Google account: it cannot be merged, it is said how many are
    // left behind, and switching over shows the account's letters and reply.
    const laptop=newDevice(),other=createAccount(sdk,laptop.getVisitor,{agent:'node'});
    const b=await laptop.getVisitor(),bRepo=createWishRepository(sdk,b);
    await bRepo.submitWish(bRepo.draft({nickname:'路人',content:'這台電腦上的匿名信。',visibility:'private'}));
    const clash=await other.signIn({credential:googleCredential('snow-1')});
    assert.equal(clash.conflict,true);assert.equal(clash.unsaved,1);
    const moved=await other.switchTo(clash.credential);assert.equal(moved.uid,uid);
    assert.deepEqual((await bRepo.myWishes()).map(w=>w.id),[second.id,sent.id]);
    // The avatar goes with the account (a guest has none in the cloud).
    assert.equal(await account.avatar(),null); assert.equal(await account.saveAvatar('penguin'),true); assert.equal(await account.avatar(),'penguin');
    await assert.rejects(account.saveAvatar('dragon'),/Unknown avatar/);
    // Signing out: a fresh anonymous visitor with no letters; signing in again brings them back.
    const out=await other.signOut();assert.equal(out.kind,'anonymous');assert.notEqual(out.uid,uid);
    assert.equal((await bRepo.myWishes()).length,0);
    // An app's own browser is refused by Google: the page is told to say so.
    assert.deepEqual(await createAccount(sdk,laptop.getVisitor,{agent:'Mozilla/5.0 (iPhone) Safari Line/14.20.0'}).signIn(),{blocked:true});
  }finally{await Promise.all(appSdk.getApps().map(app=>appSdk.deleteApp(app)));await deleteAdmin(admin);await env.cleanup();}
});

// The coloring workshop's works follow a Google account to another device; a guest's stay in the browser (docs/VENDING-DESIGN.md §12.12).
test('works kept with a Google account show on another device signed in to it; a guest sends none',async()=>{
  const { createWorksCloud } = await import('../js/services/works-cloud-core.js');
  const { mergeWorks } = await import('../js/services/vending-works.js');
  const env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});
  await env.clearFirestore();dbSdk.setLogLevel('silent');
  try{
    const pages={tree:24,snowman:28},fills=Array(24).fill('#fbf3e1'),work={key:'mj3k2-tree',item:'tree',fills,stickers:[['star',10,20,5]],finished:true,at:1765700000000};
    // A guest: nothing sent, nothing pulled.
    const guest=newDevice(),guestCloud=createWorksCloud(sdk,guest.getVisitor);
    assert.equal(await guestCloud.push(work),false);assert.equal(await guestCloud.pull(pages),null);
    // The iPad signs in and keeps a work.
    const ipad=newDevice(),ipadCloud=createWorksCloud(sdk,ipad.getVisitor);
    await createAccount(sdk,ipad.getVisitor,{agent:'node'}).signIn({credential:googleCredential('artist-1')});
    assert.equal(await ipadCloud.push(work),true);
    // The phone signs in to the same account (over from its own anonymous session) and finds it.
    const phone=newDevice(),phoneAccount=createAccount(sdk,phone.getVisitor,{agent:'node'});
    const tried=await phoneAccount.signIn({credential:googleCredential('artist-1')});
    assert.equal(tried.conflict,true);await phoneAccount.switchTo(tried.credential);
    const pulled=await createWorksCloud(sdk,phone.getVisitor).pull(pages);
    assert.deepEqual(pulled.map(w=>[w.key,w.item,w.finished,w.synced,w.stickers]),[['mj3k2-tree','tree',true,true,[['star',10,20,5]]]]);
    // The phone's own unsent work goes up; the iPad's, let go on the phone, goes from the account too.
    const mine={key:'mj3k3-snow',item:'snowman',fills:Array(28).fill('#fbf3e1'),stickers:[],finished:false,at:1765700005000};
    const { list, send } = mergeWorks([mine],pulled);assert.deepEqual(send.map(w=>w.key),['mj3k3-snow']);assert.deepEqual(list.map(w=>w.key),['mj3k3-snow','mj3k2-tree']);
    const phoneCloud=createWorksCloud(sdk,phone.getVisitor);
    for(const each of send)await phoneCloud.push(each);await phoneCloud.remove('mj3k2-tree');
    assert.deepEqual((await ipadCloud.pull(pages)).map(w=>w.key),['mj3k3-snow']);
  }finally{await env.cleanup();}
});

// Santa's village story follows a Google account to another device; a guest's stays in the browser (12/17).
test('the village story kept with a Google account comes to another device signed in to it; starting over there clears it',async()=>{
  const { createCabinCloud } = await import('../js/services/cabin-cloud-core.js');
  const { pickRecord } = await import('../js/services/cabin-progress.js');
  const env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});
  await env.clearFirestore();dbSdk.setLogLevel('silent');
  try{
    const record=JSON.stringify({story:{left:true,opened:true,seen:['tags','log'],told:true},volunteer:{mark:'J',tasks:['lichen']},clues:['care-note']}),found='["mailbox","reindeer"]';
    const guest=newDevice(),guestCloud=createCabinCloud(sdk,guest.getVisitor);
    assert.equal(await guestCloud.push({record,found}),false);assert.equal(await guestCloud.pull(),null);
    const ipad=newDevice(),ipadCloud=createCabinCloud(sdk,ipad.getVisitor,()=>2000);
    await createAccount(sdk,ipad.getVisitor,{agent:'node'}).signIn({credential:googleCredential('player-1')});
    assert.equal(await ipadCloud.push({record,found}),true);
    const phone=newDevice(),phoneAccount=createAccount(sdk,phone.getVisitor,{agent:'node'});
    const tried=await phoneAccount.signIn({credential:googleCredential('player-1')});
    if(tried.conflict)await phoneAccount.switchTo(tried.credential);
    const phoneCloud=createCabinCloud(sdk,phone.getVisitor),there=await phoneCloud.pull();
    assert.deepEqual(there,{record,found,at:2000});
    // the phone has only just begun: the account's further story is brought in
    assert.equal(pickRecord({record:JSON.stringify({bag:{held:['lichen'],used:[]}}),found:'[]'},there),'cloud');
    // started over on the phone: the account's copy goes too
    assert.equal(await phoneCloud.remove(),true);assert.equal(await ipadCloud.pull(),null);
  }finally{await env.cleanup();}
});

