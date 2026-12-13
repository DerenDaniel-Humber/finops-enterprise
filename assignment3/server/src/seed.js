require('dotenv').config();
const {mongoose,Client,Account,WorkflowActor,Transaction}=require('./models');
const {initiate}=require('./services/transactions');
const {hashPassword}=require('./services/authentication');

async function seed(){
  await mongoose.connect(process.env.MONGO_URI||'mongodb://localhost:27017/finops?replicaSet=rs0');
  const clients=[['CLI-1001','Acme Corporation','Active'],['CLI-1002','Northstar Logistics','Active'],['CLI-1003','Blue Ocean Imports','Active'],['CLI-1004','Greenfield Retail','Active'],['CLI-1005','Summit Metals','Inactive']];
  for(const [clientId,name,status] of clients)await Client.updateOne({clientId},{$setOnInsert:{clientId,name,legalName:name,industry:'Commercial',email:`finance@${clientId.toLowerCase()}.example`,status}},{upsert:true});
  const accounts=[['ACC-2001','CLI-1001','CAD',150000000],['ACC-2002','CLI-1002','CAD',80000000],['ACC-2003','CLI-1003','CAD',120000000],['ACC-2004','CLI-1004','CAD',55000000],['ACC-2005','CLI-1005','CAD',35000000],['ACC-2006','CLI-1001','USD',40000000]];
  for(const [accountId,clientId,currency,balanceMinor] of accounts)await Account.updateOne({accountId},{$setOnInsert:{accountId,clientId,currency,balanceMinor,availableMinor:balanceMinor,status:'Active',name:'Business Checking',type:'Operating',accountNumberMasked:`•••• ${accountId.slice(-4)}`}},{upsert:true});
  const actors=[['ACTOR-OPERATIONS-001','Olivia Chen','OperationsReviewer'],['ACTOR-SENIOR-001','Daniel Brooks','SeniorReviewer'],['ACTOR-COMPLIANCE-001','Priya Shah','ComplianceReviewer'],['ACTOR-POLICY-001','Morgan Lee','PolicyAdministrator'],['ACTOR-SYSTEM-001','Alex Morgan','SystemAdministrator'],['ACTOR-MANAGER-001','Taylor Reed','Manager'],['ACTOR-RISK-001','Jordan Lee','RiskAnalyst'],['ACTOR-AUDITOR-001','Casey Smith','Auditor'],['ACTOR-CUSTOMER-001','Demo Customer','Customer','CLI-1001']];
  const password=process.env.DEMO_USER_PASSWORD;
  if(!password||password.length<12)throw new Error('Set DEMO_USER_PASSWORD to a value with at least 12 characters before seeding demo users.');
  for(const [actorId,name,role,clientId] of actors){
    const {salt,hash}=hashPassword(password);
    await WorkflowActor.updateOne({actorId},{$set:{actorId,name,role,clientId,active:true,passwordSalt:salt,passwordHash:hash}},{upsert:true});
  }
  const demos=[['demo-low-2026','ACC-2001','ACC-2002',10000,'LOW-DEMO'],['demo-medium-2026','ACC-2001','ACC-2003',1500000,'MEDIUM-DEMO'],['demo-high-2026','ACC-2001','ACC-2004',10000000,'HIGH-DEMO'],['demo-critical-2026','ACC-2005','ACC-2001',10000000,'CRITICAL-DEMO']];
  for(const [key,sourceAccountId,destinationAccountId,amountMinor,reference] of demos)if(!await Transaction.findOne({idempotencyKey:key}))await initiate({idempotencyKey:key,sourceAccountId,destinationAccountId,amountMinor,currency:'CAD',reference,description:`Seeded ${reference.toLowerCase()} risk demonstration`});
  console.log('Seed complete: 5 demo clients, 6 accounts, 9 authenticated demo users and sample transactions.');
  await mongoose.disconnect();
}
seed().catch(e=>{console.error(e);process.exit(1);});
