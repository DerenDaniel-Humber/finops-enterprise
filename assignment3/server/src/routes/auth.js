const express=require('express');
const crypto=require('node:crypto');
const router=express.Router();
const {WorkflowActor,AuthSession}=require('../models');
const {asyncHandler,HttpError}=require('../utils');
const auth=require('../services/authentication');
const {recordAudit}=require('../services/audit');

const attempts=new Map();
function throttle(req){
  const key=req.ip||req.socket.remoteAddress||'unknown';
  const now=Date.now();
  const entry=attempts.get(key)||{count:0,resetAt:now+15*60*1000};
  if(entry.resetAt<=now){entry.count=0;entry.resetAt=now+15*60*1000;}
  entry.count++;attempts.set(key,entry);
  if(entry.count>10)throw new HttpError(429,'LOGIN_RATE_LIMITED','Too many sign-in attempts. Try again later.');
}
async function login(req,res){
  throttle(req);
  const {actorId,password}=req.body||{};
  if(typeof actorId!=='string'||typeof password!=='string'||!actorId||!password)throw new HttpError(400,'INVALID_CREDENTIALS','Actor ID and password are required.');
  const actor=await WorkflowActor.findOne({actorId,active:true}).select('+passwordSalt +passwordHash actorId name role clientId active');
  if(!actor||!auth.verifyPassword(password,actor.passwordSalt,actor.passwordHash)){await recordAudit({actorId:typeof actorId==='string'?actorId.slice(0,80):undefined,action:'Authentication',outcome:'Failure',resource:'Sign-in'});throw new HttpError(401,'INVALID_CREDENTIALS','The sign-in details are invalid.');}
  attempts.delete(req.ip||req.socket.remoteAddress||'unknown');
  return actor;
}
router.post('/session',asyncHandler(async(req,res)=>{
  const actor=await login(req,res);
  await recordAudit({actorId:actor.actorId,actorRole:actor.role,action:'Authentication',resource:'Session sign-in'});
  const token=crypto.randomBytes(32).toString('base64url');
  const expiresAt=new Date(Date.now()+auth.SESSION_TTL_MS);
  await AuthSession.create({tokenHash:crypto.createHash('sha256').update(token).digest('hex'),actorId:actor.actorId,expiresAt});
  auth.setSessionCookie(res,token);
  res.json({actor:{actorId:actor.actorId,name:actor.name,role:actor.role,clientId:actor.clientId||null},expiresAt});
}));
router.post('/jwt',asyncHandler(async(req,res)=>{
  const actor=await login(req,res);
  await recordAudit({actorId:actor.actorId,actorRole:actor.role,action:'Authentication',resource:'JWT sign-in'});
  const token=auth.signJwt(actor.actorId);
  res.json({token,tokenType:'Bearer',expiresIn:900,actor:{actorId:actor.actorId,name:actor.name,role:actor.role,clientId:actor.clientId||null}});
}));
router.get('/me',auth.authenticate,asyncHandler(async(req,res)=>res.json({actor:req.actor})));
router.post('/logout',auth.authenticate,asyncHandler(async(req,res)=>{
  const token=auth.readCookie(req,auth.SESSION_COOKIE);
  if(token)await AuthSession.deleteOne({tokenHash:crypto.createHash('sha256').update(token).digest('hex')});
  await recordAudit({actorId:req.actor.actorId,actorRole:req.actor.role,action:'Logout',resource:'Session sign-out'});
  auth.clearSessionCookie(res);
  res.status(204).end();
}));
module.exports=router;
