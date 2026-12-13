const express=require('express');
const router=express.Router();
const {AuditEvent}=require('../models');
const {asyncHandler,page}=require('../utils');
const {allowRoles}=require('../services/authorization');

router.get('/',allowRoles('SystemAdministrator','Auditor'),asyncHandler(async(req,res)=>{
  const {page:current,limit}=page(req.query);
  const filter={};
  if(req.query.action)filter.action=req.query.action;
  if(req.query.outcome)filter.outcome=req.query.outcome;
  if(req.query.actorId)filter.actorId=req.query.actorId;
  if(req.query.from||req.query.to){filter.createdAt={};if(req.query.from)filter.createdAt.$gte=new Date(req.query.from);if(req.query.to)filter.createdAt.$lte=new Date(`${req.query.to}T23:59:59.999Z`);}
  const [items,total]=await Promise.all([AuditEvent.find(filter).sort({createdAt:-1}).skip((current-1)*limit).limit(limit).lean(),AuditEvent.countDocuments(filter)]);
  res.json({items,pagination:{page:current,limit,total,pages:Math.ceil(total/limit)}});
}));
module.exports=router;
