const test=require('node:test');
const assert=require('node:assert/strict');
const {hashPassword,verifyPassword,signJwt,verifyJwt}=require('../services/authentication');
const {HttpError}=require('../utils');

test('password hashes validate without retaining the original password',()=>{
  const {salt,hash}=hashPassword('correct-demo-password');
  assert.notEqual(hash,'correct-demo-password');
  assert.equal(verifyPassword('correct-demo-password',salt,hash),true);
  assert.equal(verifyPassword('incorrect-password',salt,hash),false);
});

test('JWTs are signed, expiring, and reject tampering',()=>{
  process.env.JWT_SECRET='test-only-finops-jwt-secret-32chars-minimum';
  const token=signJwt('ACTOR-SYSTEM-001');
  assert.equal(verifyJwt(token),'ACTOR-SYSTEM-001');
  assert.equal(verifyJwt(`${token.slice(0,-1)}x`),null);
  assert.equal(verifyJwt('not.a.token'),null);
});

test('JWT signing refuses weak or missing secrets',()=>{
  const previous=process.env.JWT_SECRET;
  process.env.JWT_SECRET='short';
  assert.throws(()=>signJwt('ACTOR-SYSTEM-001'),error=>error instanceof HttpError&&error.code==='AUTH_CONFIGURATION_ERROR');
  if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous;
});

test('all API routes except health and sign-in require a verified identity',async()=>{
  const app=require('../app');
  const server=app.listen(0);
  const base=`http://127.0.0.1:${server.address().port}/api/v1`;
  try{
    const health=await fetch(`${base}/health`);
    assert.equal(health.status,200);
    const spoof=await fetch(`${base}/dashboard`,{headers:{'X-Actor-Id':'ACTOR-SYSTEM-001'}});
    assert.equal(spoof.status,401);
    const privateRoute=await fetch(`${base}/reports/financial`);
    assert.equal(privateRoute.status,401);
    const me=await fetch(`${base}/auth/me`);
    assert.equal(me.status,401);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
