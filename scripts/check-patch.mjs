#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const src = path.join(process.argv[2], 'src/lib/services/audiobookshelf/requester-tag-users.ts');
const file = fs.readFileSync(src, 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rmab-patch-test-'));
try {
  const isolated = file
    .replace("import { prisma } from '@/lib/db';", "const prisma = {};")
    .replace("import type { RMABLogger } from '@/lib/utils/logger';", "")
    .replace("import { REQUESTER_TAG_PREFIX } from '@/lib/constants/requester-tags';", "const REQUESTER_TAG_PREFIX = 'req:';");
  assert.notEqual(isolated, file);
  const testfile = path.join(tmp, 'requester-tag-users.ts');
  fs.writeFileSync(testfile, isolated);
  const { requesterTag, buildRequesterTagMap } = await import(pathToFileURL(testfile));
  const u = (id, plexUsername, extra={}) => ({ id, plexUsername, deletedAt:null, registrationStatus:'approved', ...extra });
  delete process.env.RMAB_REQUESTER_TAG_LENGTH;
  assert.equal(requesterTag('John Smith'),'req:john_smith');
  process.env.RMAB_REQUESTER_TAG_LENGTH='0';
  assert.equal(requesterTag('John Smith'),'req:john_smith');
  process.env.RMAB_REQUESTER_TAG_LENGTH='4';
  assert.equal(requesterTag(' José Silva '),'req:jose');
  assert.equal(requesterTag('AL'),'req:al');
  assert.equal(requesterTag('John.Smith@example.com'),'req:john');
  let m=buildRequesterTagMap([u('1','JohnSmith'),u('2','JohnJones'),u('3','Alice')]);
  assert.equal(m.tagByUser.has('1'),false);
  assert.equal(m.tagByUser.has('2'),false);
  assert.equal(m.tagByUser.get('3'),'req:alic');
  assert.equal(m.warnings.shared[0].tag,'req:john');
  m=buildRequesterTagMap([u('1','JohnSmith'),u('2','JohnJones',{registrationStatus:'pending_approval'})]);
  assert.equal(m.tagByUser.get('1'),'req:john');
  assert.equal(m.warnings.lookalikes.length,1);
  process.env.RMAB_REQUESTER_TAG_LENGTH='2';
  assert.equal(requesterTag('--alice'),'');
  assert.equal(requesterTag('李雷'),'');
  assert.equal(requesterTag('Дочь 1'),'');
  for(const length of ['','-1','1.5','65','x','04']) {
    process.env.RMAB_REQUESTER_TAG_LENGTH=length;
    assert.equal(requesterTag('Alice'),'');
  }
  process.env.RMAB_REQUESTER_TAG_LENGTH='4';
  process.env.RMAB_REQUESTER_TAG_ALIASES='{"1":"haxx"}';
  m=buildRequesterTagMap([u('1','JohnSmith'),u('2','JohnJones'),u('3','Alice')]);
  assert.equal(m.tagByUser.get('1'),'req:haxx');
  assert.equal(m.tagByUser.get('2'),'req:john');
  assert.equal(m.tagByUser.get('3'),'req:alic');
  assert.equal(m.warnings.shared.length,0);
  assert.equal(buildRequesterTagMap([u('1','Renamed')]).tagByUser.get('1'),'req:haxx');
  m=buildRequesterTagMap([u('1','JohnSmith'),u('2','HaxxOther')]);
  assert.equal(m.tagByUser.size,0);
  assert.equal(m.warnings.shared[0].tag,'req:haxx');
  m=buildRequesterTagMap([u('1','JohnSmith',{deletedAt:new Date()}),u('2','HaxxOther')]);
  assert.equal(m.tagByUser.has('1'),false);
  assert.equal(m.warnings.deletedOverlaps[0].tag,'req:haxx');
  for(const aliases of ['bad json','null','[]','{"1":"bad alias"}','{"1":4}']) {
    process.env.RMAB_REQUESTER_TAG_ALIASES=aliases;
    assert.equal(requesterTag('Alice','1'),'');
  }
  delete process.env.RMAB_REQUESTER_TAG_ALIASES;
  console.log('34 focused assertions passed against actual patched functions; imports isolated.');
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
