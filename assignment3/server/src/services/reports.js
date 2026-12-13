const {Client,Account,Transaction,RiskAssessment,ApprovalWorkflow,ApprovalDecision,IntegrationLog}=require('../models');
const {HttpError}=require('../utils');

const dateFilter=(query)=>{
 const range={};
 if(query.from){const from=new Date(query.from);if(Number.isNaN(from.getTime()))throw new HttpError(400,'INVALID_DATE','from must be a valid date.');range.$gte=from;}
 if(query.to){const to=new Date(`${query.to}T23:59:59.999Z`);if(Number.isNaN(to.getTime()))throw new HttpError(400,'INVALID_DATE','to must be a valid date.');range.$lte=to;}
 if(query.from&&query.to&&new Date(query.from)>new Date(query.to))throw new HttpError(400,'INVALID_DATE_RANGE','from must be before to.');
 return range;
};
function transactionFilter(query){const filter={},dates=dateFilter(query);if(Object.keys(dates).length)filter.createdAt=dates;for(const key of ['status','currency','riskLevel','transactionType'])if(query[key])filter[key]=query[key];if(query.clientId)filter.$or=[{sourceClientId:query.clientId},{destinationClientId:query.clientId}];return filter;}
function accountFilter(query){const filter={};if(query.currency)filter.currency=query.currency;if(query.accountType)filter.type=query.accountType;if(query.clientId)filter.clientId=query.clientId;return filter;}
const sumByCurrency=(rows,key='amountMinor')=>rows.reduce((result,row)=>{result[row.currency]=(result[row.currency]||0)+(row[key]||0);return result;},{});

async function transactions(query={}){
 const filter=transactionFilter(query);
 const [records,byStatus,volume]=await Promise.all([
  Transaction.find(filter).sort({createdAt:-1}).limit(1000).lean(),
  Transaction.aggregate([{$match:filter},{$group:{_id:'$status',count:{$sum:1}}}]),
  Transaction.aggregate([{$match:filter},{$group:{_id:'$currency',amountMinor:{$sum:'$amountMinor'},count:{$sum:1}}}]),
 ]);
 const byCurrency=Object.fromEntries(volume.map(row=>[row._id,row.amountMinor]));
 return {summary:{transactionCount:byStatus.reduce((sum,row)=>sum+row.count,0),byStatus:Object.fromEntries(byStatus.map(row=>[row._id,row.count])),volumeByCurrency:byCurrency},charts:{byStatus:byStatus.map(row=>({label:row._id,value:row.count})),byCurrency:Object.entries(byCurrency).map(([label,value])=>({label,value}))},records};
}

async function financial(query={}){
 const filter={...transactionFilter(query),status:'Completed'};
 const [records,flows,balances]=await Promise.all([
  Transaction.find(filter).sort({createdAt:-1}).limit(1000).lean(),
  Transaction.aggregate([{$match:filter},{$group:{_id:'$currency',amountMinor:{$sum:'$amountMinor'},count:{$sum:1}}}]),
  Account.aggregate([{$match:accountFilter(query)},{$group:{_id:'$currency',balanceMinor:{$sum:'$balanceMinor'}}}]),
 ]);
 const inflows=Object.fromEntries(flows.map(row=>[row._id,row.amountMinor]));
 const accountBalances=Object.fromEntries(balances.map(row=>[row._id,row.balanceMinor]));
 const currencies=new Set([...Object.keys(inflows),...Object.keys(accountBalances)]),outflows={},netCashFlow={};
 for(const currency of currencies){outflows[currency]=inflows[currency]||0;netCashFlow[currency]=(inflows[currency]||0)-outflows[currency];}
 const transactionVolume=flows.reduce((sum,row)=>sum+row.count,0);
 return {summary:{transactionVolume,inflows,outflows,netCashFlow,accountBalances},charts:{accountBalances:Object.entries(accountBalances).map(([label,value])=>({label,value})),transactionVolume:[{label:'Completed transactions',value:transactionVolume}]},records};
}

async function clients(query={}){
 const filter={};if(query.clientId)filter.clientId=query.clientId;if(query.status)filter.status=query.status;const dates=dateFilter(query);if(Object.keys(dates).length)filter.createdAt=dates;
 const [records,accounts,statusGroups,activity]=await Promise.all([
  Client.find(filter).sort({createdAt:-1}).limit(1000).lean(),Account.find(accountFilter(query)).lean(),
  Client.aggregate([{$match:filter},{$group:{_id:'$status',count:{$sum:1}}}]),
  Transaction.aggregate([{$match:transactionFilter(query)},{$project:{clientIds:['$sourceClientId','$destinationClientId']}},{$unwind:'$clientIds'},{$group:{_id:'$clientIds',count:{$sum:1}}}]),
 ]);
 const activityMap=Object.fromEntries(activity.map(row=>[row._id,row.count])),byStatus=Object.fromEntries(statusGroups.map(row=>[row._id,row.count]));
 return {summary:{totalClients:statusGroups.reduce((sum,row)=>sum+row.count,0),active:byStatus.Active||0,inactive:byStatus.Inactive||0,suspended:byStatus.Suspended||0,accountCount:accounts.length},charts:{clientStatus:['Active','Inactive','Suspended'].map(label=>({label,value:byStatus[label]||0})),accountDistribution:['CAD','USD'].map(label=>({label,value:accounts.filter(account=>account.currency===label).length}))},records:records.map(client=>({...client,accountCount:accounts.filter(account=>account.clientId===client.clientId).length,transactionCount:activityMap[client.clientId]||0}))};
}

async function risks(query={}){
 const filter={};if(query.riskLevel)filter.riskLevel=query.riskLevel;const dates=dateFilter(query);if(Object.keys(dates).length)filter.assessedAt=dates;
 const [records,levels,alerts,cases]=await Promise.all([
  RiskAssessment.find(filter).sort({assessedAt:-1}).limit(1000).lean(),
  RiskAssessment.aggregate([{$match:filter},{$group:{_id:'$riskLevel',count:{$sum:1}}}]),
  RiskAssessment.countDocuments({...filter,riskLevel:{$in:['High','Critical']}}),
  ApprovalWorkflow.countDocuments({status:{$in:['Pending','InReview','Escalated']}}),
 ]);
 const byRiskLevel=Object.fromEntries(['Low','Medium','High','Critical'].map(level=>[level,0]));levels.forEach(row=>byRiskLevel[row._id]=row.count);
 return {summary:{assessments:levels.reduce((sum,row)=>sum+row.count,0),alerts,cases,byRiskLevel},charts:{byRiskLevel:Object.entries(byRiskLevel).map(([label,value])=>({label,value}))},records};
}

async function approvals(query={}){
 const dates=dateFilter(query),filter={};if(query.status)filter.status=query.status;if(Object.keys(dates).length)filter.createdAt=dates;
 const [records,groups,decisions]=await Promise.all([
  ApprovalWorkflow.find(filter).sort({createdAt:-1}).limit(1000).lean(),
  ApprovalWorkflow.aggregate([{$match:filter},{$group:{_id:'$status',count:{$sum:1},averageDurationMs:{$avg:{$cond:[{$in:['$status',['Approved','Rejected']]},{$subtract:['$updatedAt','$createdAt']},null]}}}}]),
  ApprovalDecision.find(Object.keys(dates).length?{decidedAt:dates}:{}).sort({decidedAt:-1}).limit(1000).lean(),
 ]);
 const byStatus=Object.fromEntries(groups.map(row=>[row._id,row.count])),finished=groups.filter(row=>['Approved','Rejected'].includes(row._id));
 const totalFinished=finished.reduce((sum,row)=>sum+row.count,0),durationMs=finished.reduce((sum,row)=>sum+(row.averageDurationMs||0)*row.count,0);
 return {summary:{pending:(byStatus.Pending||0)+(byStatus.InReview||0)+(byStatus.Escalated||0),approved:byStatus.Approved||0,rejected:byStatus.Rejected||0,averageProcessingMinutes:totalFinished?Math.round(durationMs/totalFinished/60000):0},charts:{byStatus:['Pending','InReview','Approved','Rejected','Escalated'].map(label=>({label,value:byStatus[label]||0}))},records,decisions};
}

async function integrations(query={}){
 const filter={};if(query.operation)filter.operation=query.operation;if(query.status)filter.status=query.status;const dates=dateFilter(query);if(Object.keys(dates).length)filter.createdAt=dates;
 const [records,groups]=await Promise.all([
  IntegrationLog.find(filter).sort({createdAt:-1}).limit(1000).lean(),
  IntegrationLog.aggregate([{$match:filter},{$group:{_id:'$status',count:{$sum:1},averageResponseTimeMs:{$avg:'$responseTimeMs'}}}]),
 ]);
 const byStatus=Object.fromEntries(groups.map(row=>[row._id,row.count])),totalRequests=groups.reduce((sum,row)=>sum+row.count,0),successful=byStatus.Success||0,failed=byStatus.Failed||0;
 const averageResponseTimeMs=totalRequests?Math.round(groups.reduce((sum,row)=>sum+(row.averageResponseTimeMs||0)*row.count,0)/totalRequests):0;
 return {summary:{totalRequests,successful,failed,successRate:totalRequests?Math.round(successful*100/totalRequests):0,averageResponseTimeMs},charts:{byStatus:['Success','Failed','Pending'].map(label=>({label,value:byStatus[label]||0}))},records};
}

async function overview(query={}){const [financialReport,transactionReport,clientReport,riskReport,approvalReport,integrationReport]=await Promise.all([financial(query),transactions(query),clients(query),risks(query),approvals(query),integrations(query)]);return {financial:financialReport.summary,transactions:transactionReport.summary,clients:clientReport.summary,risks:riskReport.summary,approvals:approvalReport.summary,integrations:integrationReport.summary};}
module.exports={overview,financial,transactions,clients,risks,approvals,integrations};
