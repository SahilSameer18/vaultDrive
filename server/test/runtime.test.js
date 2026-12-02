import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { EventEmitter } from 'node:events';
import { validateEnvironment } from '../src/config/environment.js';
import { installHealthRoutes } from '../src/utils/health.js';
import { startServer } from '../src/utils/serverLifecycle.js';
import { descendantIds } from '../src/utils/folderTree.js';

const valid={DATABASE_URL:'postgresql://user:password@localhost/test',ACCESS_TOKEN_SECRET:'a'.repeat(32),REFRESH_TOKEN_SECRET:'b'.repeat(32),SHARE_ACCESS_TOKEN_SECRET:'c'.repeat(32),CLOUDINARY_CLOUD_NAME:'test',CLOUDINARY_API_KEY:'key',CLOUDINARY_API_SECRET:'secret',GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com'};
test('configuration fails closed without exposing secret values',()=>{
 assert.equal(validateEnvironment(valid).port,3000);
 assert.throws(()=>validateEnvironment({...valid,PORT:'0'}),/PORT/);
 assert.throws(()=>validateEnvironment({...valid,NODE_ENV:'production',CLIENT_URL:'http://localhost:5173',PUBLIC_API_URL:'https://api.example.test'}),/CLIENT_URL/);
 assert.throws(()=>validateEnvironment({...valid,ACCESS_TOKEN_EXPIRY:'900'}),/ACCESS_TOKEN_EXPIRY/);
 assert.throws(()=>validateEnvironment({...valid,DATABASE_URL:'private-secret-value'}),(err)=>!err.message.includes('private-secret-value'));
 assert.throws(()=>validateEnvironment({...valid,NODE_ENV:'production',CLIENT_URL:'https://app.example.test',PUBLIC_API_URL:'https://api.example.test',REFRESH_TOKEN_SECRET:valid.ACCESS_TOKEN_SECRET}),/distinct/);
});
test('readiness reports database failures and shutdown without exposing internal errors',async()=>{
 let fail=false;const db={$queryRaw:async()=>{if(fail)throw new Error('private connection string');return[1];}};
 const app=express();installHealthRoutes(app,db,10);const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const origin=`http://127.0.0.1:${server.address().port}`;
 try{
  assert.equal((await fetch(origin+'/health/live')).status,200);assert.equal((await fetch(origin+'/health/ready')).status,200);
  fail=true;let res=await fetch(origin+'/health/ready');assert.equal(res.status,503);assert.deepEqual(await res.json(),{status:'not_ready'});
  fail=false;app.locals.shuttingDown=true;assert.equal((await fetch(origin+'/health/ready')).status,503);
 }finally{await new Promise(r=>server.close(r));}
});
test('startup connects before listening and shutdown is idempotent and disconnects once',async()=>{
 const events=[];const app=express();app.get('/',(req,res)=>res.end('ok'));
 const db={$connect:async()=>events.push('connect'),$queryRaw:async()=>events.push('probe'),$disconnect:async()=>events.push('disconnect')};
 const signals=new EventEmitter();const runtime=await startServer({app,db,port:0,host:'127.0.0.1',signals,cleanup:async()=>events.push('cleanup')});
 assert.deepEqual(events.slice(0,2),['connect','probe']);assert.equal((await fetch(`http://127.0.0.1:${runtime.server.address().port}`)).status,200);
 await Promise.all([runtime.shutdown(),runtime.shutdown()]);assert.equal(events.filter(x=>x==='disconnect').length,1);assert.equal(signals.listenerCount('SIGTERM'),0);assert.equal(app.locals.shuttingDown,true);
});
test('deep and cyclic folder graphs terminate without repeated scans or duplicate IDs',()=>{
 const folders=Array.from({length:15000},(_,i)=>({id:String(i),parentId:i?String(i-1):null}));
 assert.equal(descendantIds(folders,['0']).length,15000);
 assert.deepEqual(descendantIds([{id:'a',parentId:'b'},{id:'b',parentId:'a'}],['a']),['a','b']);
});


test('shutdown drains an active response before disconnecting the database',async()=>{
 let release,started;const waiting=new Promise(resolve=>{started=resolve;});const gate=new Promise(resolve=>{release=resolve;});let disconnected=false;
 const app=express();app.get('/slow',async(req,res)=>{started();await gate;res.end('finished');});
 const db={$connect:async()=>{},$queryRaw:async()=>[1],$disconnect:async()=>{disconnected=true;}};
 const runtime=await startServer({app,db,port:0,host:'127.0.0.1',signals:new EventEmitter(),cleanup:async()=>{}});
 const request=fetch(`http://127.0.0.1:${runtime.server.address().port}/slow`);await waiting;
 const stopped=runtime.shutdown();assert.equal(disconnected,false);release();assert.equal(await(await request).text(),'finished');await stopped;assert.equal(disconnected,true);
});
test('failed database startup disconnects without opening a listener',async()=>{
 let disconnected=false;
 const db={$connect:async()=>{},$queryRaw:async()=>{throw new Error('offline');},$disconnect:async()=>{disconnected=true;}};
 await assert.rejects(startServer({app:express(),db,port:0,cleanup:async()=>{}}),/offline/);assert.equal(disconnected,true);
});
