import {test,after,mock} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createTestDatabase } from './helpers/postgres.js';
const database=await createTestDatabase();const db=database.prisma;
after(()=>database.close());
mock.module(new URL('../src/lib/prisma.js',import.meta.url).href,{defaultExport:db});
const {withUserLock}=await import('../src/utils/userTransaction.js');
const {storageUsage,assertQuota,STORAGE_QUOTA}=await import('../src/utils/storage.js');
const {updateFolder}=await import('../src/controllers/folder.controller.js');
const user=()=>db.user.create({data:{email:`${crypto.randomUUID()}@example.test`,username:crypto.randomUUID()}});
async function move(userId,id,parentId){let error;await updateFolder({user:{id:userId},params:{id},body:{parentId}},{json(value){return value;},status(){return this;}},value=>{error=value;});return error;}
test('real PostgreSQL row locks prevent two reservations from spending the same quota',async()=>{
 const owner=await user();
 await db.file.create({data:{name:'retained',size:STORAGE_QUOTA-30*1024**2,mimeType:'text/plain',url:'https://res.cloudinary.com/test',publicId:crypto.randomUUID(),userId:owner.id}});
 const reserve=()=>withUserLock(owner.id,async(tx)=>{const usage=await storageUsage(tx,owner.id);assertQuota(usage.totalBytes+20*1024**2);return tx.pendingUpload.create({data:{id:crypto.randomUUID(),userId:owner.id,publicId:crypto.randomUUID(),size:20*1024**2,expiresAt:new Date(Date.now()+60000)}});});
 const results=await Promise.allSettled([reserve(),reserve()]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.find(r=>r.status==='rejected').reason.statusCode,409);assert.equal(await db.pendingUpload.count({where:{userId:owner.id}}),1);
});
test('real transactions roll back failed writes and concurrent folder moves cannot form a cycle',async()=>{
 const owner=await user();const a=await db.folder.create({data:{name:'A',userId:owner.id}}),b=await db.folder.create({data:{name:'B',userId:owner.id}});
 const results=await Promise.all([move(owner.id,a.id,b.id),move(owner.id,b.id,a.id)]);assert.equal(results.filter(Boolean).length,1);assert.equal(results.find(Boolean).statusCode,400);
 await assert.rejects(withUserLock(owner.id,async(tx)=>{await tx.folder.create({data:{name:'Rollback',userId:owner.id}});throw new Error('rollback');}),/rollback/);
 assert.equal(await db.folder.count({where:{userId:owner.id,name:'Rollback'}}),0);
});
test('inspect the indexed file listing plan against a representative account distribution',async(t)=>{
 await db.$executeRawUnsafe(`INSERT INTO "User" (id,email,username,"updatedAt") SELECT 'plan-'||i, 'plan-'||i||'@example.test','plan-'||i,now() FROM generate_series(1,100) i`);
 await db.$executeRawUnsafe(`INSERT INTO "File" (id,name,size,"mimeType",url,"publicId","userId","updatedAt") SELECT 'plan-file-'||i, 'File '||i,1,'text/plain','https://example.test','plan-asset-'||i,'plan-'||((i%100)+1),now() FROM generate_series(1,10000) i`);
 await db.$executeRawUnsafe('ANALYZE "File"');
 const plan=await db.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id,name FROM "File" WHERE "userId"='plan-1' AND "deletedAt" IS NULL ORDER BY "createdAt" DESC LIMIT 20`);
 const text=JSON.stringify(plan);assert.match(text,/Index Scan|Bitmap Index Scan/);assert.match(text,/File_userId/);
 t.diagnostic('10,000 retained files across 100 accounts: existing user/deletion indexes were selected. No speculative search index was added.');
});
