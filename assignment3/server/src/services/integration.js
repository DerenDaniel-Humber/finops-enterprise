const {IntegrationConfig,IntegrationLog}=require('../models');
const {id,HttpError}=require('../utils');

const defaultConfig={key:'primary',serviceName:'Simulated Financial Service',baseUrl:process.env.EXTERNAL_SERVICE_URL||'http://financial-service:4100',timeoutMs:Number(process.env.EXTERNAL_SERVICE_TIMEOUT_MS||5000),authenticationType:'None (simulated service)',enabled:true};
async function getConfig(){return (await IntegrationConfig.findOne({key:'primary'}))||defaultConfig;}
function safeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
function redact(value){if(Array.isArray(value))return value.map(redact);if(!value||typeof value!=='object')return value;return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,/account(number|_number)|token|secret|password|authorization|credential/i.test(key)?'[REDACTED]':redact(item)]));}
async function saveLog(fields){return IntegrationLog.create({integrationId:id('INT'),...fields});}
async function request(operation,path,{method='GET',body,transactionReference}={}){
 const config=await getConfig();const started=Date.now();let fields={operation,transactionReference,transactionId:transactionReference,endpoint:path,method,status:'Failed',requestSummary:body?redact(body):undefined,requestData:body?redact(body):undefined};
 try{
  if(!config.enabled)throw new Error('External service is disabled.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),config.timeoutMs);
  let response;try{response=await fetch(new URL(path,config.baseUrl),{method,headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined,signal:controller.signal});}finally{clearTimeout(timer);}fields.httpStatus=response.status;
  const data=await response.json().catch(()=>({message:'Invalid JSON response'}));
  if(!response.ok)throw new Error(data.message||`External service returned HTTP ${response.status}.`);
  fields={...fields,status:'Success',httpStatus:response.status,externalReference:data.externalReference||data.transactionId,responseSummary:data,responseData:data,responseTimeMs:Date.now()-started,responseTime:Date.now()-started};
  await saveLog(fields);return data;
 }catch(error){fields={...fields,status:'Failed',errorDetails:error.name==='AbortError'?`Request timed out after ${config.timeoutMs} ms.`:error.message,errorMessage:error.name==='AbortError'?`Request timed out after ${config.timeoutMs} ms.`:error.message,responseTimeMs:Date.now()-started,responseTime:Date.now()-started};await saveLog(fields);throw new HttpError(502,'EXTERNAL_SERVICE_ERROR',fields.errorDetails);}
}
async function health(){return request('Health check','/api/health');}
async function verifyAccount(body){if(!body||typeof body.accountNumber!=='string'||!body.accountNumber.trim())throw new HttpError(400,'VALIDATION_ERROR','accountNumber is required.');return request('Account verification','/api/accounts/verify',{method:'POST',body:{accountNumber:body.accountNumber.trim(),currency:body.currency||'CAD'}});}
async function submitTransaction(tx){return request('Transaction submission','/api/transactions',{method:'POST',transactionReference:tx.transactionId,body:{transactionId:tx.transactionId,idempotencyKey:tx.transactionId,sourceAccountId:tx.sourceAccountId,destinationAccountId:tx.destinationAccountId,amountMinor:tx.amountMinor,currency:tx.currency,approvalStatus:tx.approvalStatus}});}
async function transactionStatus(externalId,transactionReference){return request('Transaction status',`/api/transactions/${encodeURIComponent(externalId)}`,{transactionReference});}
async function exchangeRates(){return request('Exchange rates','/api/exchange-rates');}
module.exports={defaultConfig,getConfig,safeUrl,redact,saveLog,request,health,verifyAccount,submitTransaction,transactionStatus,exchangeRates};
