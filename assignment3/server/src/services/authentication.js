const crypto=require('node:crypto');
const {WorkflowActor,AuthSession}=require('../models');
const {HttpError}=require('../utils');

const SESSION_COOKIE='finops_session';
const SESSION_TTL_MS=8*60*60*1000;
const JWT_TTL_SECONDS=15*60;

function hashPassword(password,salt=crypto.randomBytes(16).toString('hex')){
  return {salt,hash:crypto.scryptSync(String(password),salt,64).toString('hex')};
}
function verifyPassword(password,salt,expected){
  if(!salt||!expected)return false;
  const actual=crypto.scryptSync(String(password),salt,64);
  const stored=Buffer.from(expected,'hex');
  return actual.length===stored.length&&crypto.timingSafeEqual(actual,stored);
}
function signJwt(actorId){
  const secret=process.env.JWT_SECRET;
  if(!secret||secret.length<32)throw new HttpError(503,'AUTH_CONFIGURATION_ERROR','JWT_SECRET must contain at least 32 characters.');
  const header=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
  const now=Math.floor(Date.now()/1000);
  const payload=Buffer.from(JSON.stringify({sub:actorId,iat:now,exp:now+JWT_TTL_SECONDS,iss:'finops-enterprise'})).toString('base64url');
  const input=`${header}.${payload}`;
  return `${input}.${crypto.createHmac('sha256',secret).update(input).digest('base64url')}`;
}
function verifyJwt(token){
  const secret=process.env.JWT_SECRET;
  if(!secret||secret.length<32)return null;
  const parts=String(token||'').split('.');
  if(parts.length!==3)return null;
  const input=`${parts[0]}.${parts[1]}`;
  const expected=crypto.createHmac('sha256',secret).update(input).digest();
  let actual;
  try{actual=Buffer.from(parts[2],'base64url');}catch{return null;}
  if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return null;
  try{const header=JSON.parse(Buffer.from(parts[0],'base64url').toString());const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString());if(header.alg!=='HS256'||payload.iss!=='finops-enterprise'||!payload.sub||payload.exp<=Date.now()/1000)return null;return payload.sub;}catch{return null;}
}
function readCookie(req,name){
  const raw=req.headers.cookie||'';
  for(const part of raw.split(';')){const [key,...rest]=part.trim().split('=');if(key===name)return decodeURIComponent(rest.join('='));}
  return null;
}
function setSessionCookie(res,token){
  const secure=process.env.NODE_ENV==='production'?'; Secure':'';
  res.setHeader('Set-Cookie',`${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/api/v1; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS/1000)}${secure}`);
}
function clearSessionCookie(res){
  const secure=process.env.NODE_ENV==='production'?'; Secure':'';
  res.setHeader('Set-Cookie',`${SESSION_COOKIE}=; Path=/api/v1; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}
async function actorForId(actorId){
  if(!actorId)return null;
  return WorkflowActor.findOne({actorId,active:true}).select('actorId name role clientId active').lean();
}
async function authenticate(req,_res,next){
  try{
    const authorization=req.get('Authorization')||'';
    let actorId=null;
    if(authorization.startsWith('Bearer '))actorId=verifyJwt(authorization.slice(7));
    else {
      const token=readCookie(req,SESSION_COOKIE);
      if(token){
        const tokenHash=crypto.createHash('sha256').update(token).digest('hex');
        const session=await AuthSession.findOne({tokenHash,expiresAt:{$gt:new Date()}}).lean();
        actorId=session?.actorId||null;
        if(actorId&&['POST','PUT','PATCH','DELETE'].includes(req.method)){
          const origin=req.get('Origin');
          const allowed=new Set([process.env.CLIENT_ORIGIN,'http://localhost:5173','http://127.0.0.1:5173'].filter(Boolean));
          if(origin&&allowed.size&&!allowed.has(origin))throw new HttpError(403,'CSRF_ORIGIN_REJECTED','The request origin is not allowed.');
        }
      }
    }
    const actor=await actorForId(actorId);
    if(!actor)throw new HttpError(401,'AUTHENTICATION_REQUIRED','Sign in with a valid account to continue.');
    req.actor=actor;
    next();
  }catch(error){next(error);}
}
module.exports={SESSION_COOKIE,SESSION_TTL_MS,hashPassword,verifyPassword,signJwt,verifyJwt,readCookie,setSessionCookie,clearSessionCookie,actorForId,authenticate};
