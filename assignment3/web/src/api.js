const base=import.meta.env.VITE_API_URL||'/api/v1';
export async function api(path,options={}){const headers={...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})};const response=await fetch(`${base}${path}`,{...options,credentials:'include',headers});if(!response.ok){const data=await response.json().catch(()=>({}));const error=new Error(data.error?.message||'Request failed');error.code=data.error?.code;error.status=response.status;throw error;}if(options.raw)return response.blob();return response.json().catch(()=>({}));}
export const money=(minor,currency='CAD')=>new Intl.NumberFormat('en-CA',{style:'currency',currency,maximumFractionDigits:2}).format((minor||0)/100);
export const date=(value)=>value?new Date(value).toLocaleString():'—';
