const crypto=require('node:crypto');
const {AuditEvent}=require('../models');

async function recordAudit({actorId,actorRole,action,outcome='Success',resource,details={}}){
  return AuditEvent.create({eventId:`AUD-${crypto.randomUUID()}`,actorId,actorRole,action,outcome,resource,details});
}
module.exports={recordAudit};
