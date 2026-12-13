const express=require('express');
const router=express.Router();
const {WorkflowActor}=require('../models');
const {asyncHandler,HttpError}=require('../utils');
const {allowRoles}=require('../services/authorization');
const {hashPassword}=require('../services/authentication');
const {recordAudit}=require('../services/audit');

const roles={
  SystemAdministrator:'Manages integration settings, users, security controls, and authorized administration.',
  Manager:'Reviews financial, operational, and management reporting.',
  OperationsReviewer:'Reviews transactions, approvals, and integration activity.',
  SeniorReviewer:'Reviews high-risk transactions, approvals, and risk reporting.',
  ComplianceReviewer:'Reviews compliance risk and approval activity.',
  RiskAnalyst:'Reviews risk assessments, alerts, and risk reporting.',
  Auditor:'Reads authorized reports, integration history, and security audit events.',
  Customer:'Reads personal account, transaction, and financial report information only.'
};
router.get('/roles',asyncHandler(async(_req,res)=>res.json(Object.entries(roles).map(([role,description])=>({role,description})))));
router.get('/users',allowRoles('SystemAdministrator'),asyncHandler(async(_req,res)=>res.json(await WorkflowActor.find().select('actorId name role clientId active createdAt').sort({name:1}).lean())));
router.post('/users',allowRoles('SystemAdministrator'),asyncHandler(async(req,res)=>{
  const {actorId,name,role,clientId,password}=req.body||{};
  if(typeof actorId!=='string'||!/^ACTOR-[A-Z0-9-]{3,72}$/.test(actorId)||typeof name!=='string'||!name.trim()||!Object.hasOwn(roles,role)||typeof password!=='string'||password.length<12)throw new HttpError(400,'VALIDATION_ERROR','Provide a valid actor ID, name, supported role, and password with at least 12 characters.');
  if(role==='Customer'&&!clientId)throw new HttpError(400,'CLIENT_REQUIRED','Customer accounts must be assigned a client ID.');
  const {salt,hash}=hashPassword(password);
  const actor=await WorkflowActor.create({actorId,name:name.trim(),role,clientId,active:true,passwordSalt:salt,passwordHash:hash});
  await recordAudit({actorId:req.actor.actorId,actorRole:req.actor.role,action:'User creation',resource:actorId,details:{role}});
  res.status(201).json({actorId:actor.actorId,name:actor.name,role:actor.role,clientId:actor.clientId||null,active:actor.active});
}));
router.patch('/users/:actorId',allowRoles('SystemAdministrator'),asyncHandler(async(req,res)=>{
  const target=await WorkflowActor.findOne({actorId:req.params.actorId});
  if(!target)throw new HttpError(404,'USER_NOT_FOUND','User was not found.');
  const changes={};
  if(typeof req.body.active==='boolean'){if(req.body.active===false&&target.actorId===req.actor.actorId)throw new HttpError(400,'CANNOT_DISABLE_SELF','You cannot disable your own account.');changes.active=req.body.active;}
  if(req.body.role!==undefined){if(!Object.hasOwn(roles,req.body.role))throw new HttpError(400,'INVALID_ROLE','The requested role is not supported.');changes.role=req.body.role;}
  if(typeof req.body.password==='string'){if(req.body.password.length<12)throw new HttpError(400,'INVALID_PASSWORD','Password must contain at least 12 characters.');Object.assign(changes,hashPassword(req.body.password));}
  if(!Object.keys(changes).length)throw new HttpError(400,'VALIDATION_ERROR','Provide an active flag, supported role, or valid new password.');
  Object.assign(target,changes);await target.save();
  await recordAudit({actorId:req.actor.actorId,actorRole:req.actor.role,action:'User update',resource:target.actorId,details:{changedFields:Object.keys(changes).filter(key=>!['passwordSalt','passwordHash'].includes(key))}});
  res.json({actorId:target.actorId,name:target.name,role:target.role,clientId:target.clientId||null,active:target.active});
}));
module.exports=router;
