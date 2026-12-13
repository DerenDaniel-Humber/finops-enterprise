import React,{useEffect,useState}from'react';
import{api}from'../api';

const roleNames=['SystemAdministrator','Manager','OperationsReviewer','SeniorReviewer','ComplianceReviewer','RiskAnalyst','Auditor','Customer'];
function PageTitle({title,subtitle}){return <div className="page-title"><div><h2>{title}</h2><p>{subtitle}</p></div></div>}
function ErrorBox({children}){return children?<div className="error">{children}</div>:null}
export function UserManagement(){
  const[data,setData]=useState([]);const[error,setError]=useState('');const[busy,setBusy]=useState(true);const[form,setForm]=useState({actorId:'',name:'',role:'OperationsReviewer',clientId:'',password:''});
  async function refresh(){setBusy(true);try{setData(await api('/users'));setError('')}catch(e){setError(e.message)}finally{setBusy(false)}}
  useEffect(()=>{refresh()},[]);
  async function submit(event){event.preventDefault();setError('');try{await api('/users',{method:'POST',body:JSON.stringify(form)});setForm({actorId:'',name:'',role:'OperationsReviewer',clientId:'',password:''});await refresh()}catch(e){setError(e.message)}}
  return <><PageTitle title="User Management" subtitle="Create authenticated application users and assign one of the supported roles."/><ErrorBox>{error}</ErrorBox><section className="panel"><h3>Create user</h3><form className="form-card user-form" onSubmit={submit}><div className="form-grid"><label>Actor ID<input required value={form.actorId} onChange={e=>setForm({...form,actorId:e.target.value})} placeholder="ACTOR-NEW-001"/></label><label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Role<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{roleNames.map(role=><option key={role} value={role}>{role}</option>)}</select></label><label>Client ID <small>(required for customers)</small><input value={form.clientId} onChange={e=>setForm({...form,clientId:e.target.value})}/></label><label>Temporary password<input required minLength="12" type="password" autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label></div><button className="button primary">Create user</button></form></section><section className="panel"><div className="panel-heading"><h3>Application users</h3><button className="button" onClick={refresh}>Refresh</button></div>{busy?<div className="empty">Loading users…</div>:<div className="table-wrap"><table><thead><tr><th>Actor ID</th><th>Name</th><th>Role</th><th>Client</th><th>Status</th></tr></thead><tbody>{data.map(user=><tr key={user.actorId}><td>{user.actorId}</td><td>{user.name}</td><td>{user.role}</td><td>{user.clientId||'—'}</td><td>{user.active?'Active':'Disabled'}</td></tr>)}</tbody></table>{!data.length&&<div className="empty">No users found</div>}</div>}</section></>
}
export function RoleManagement(){
  const[roles,setRoles]=useState([]);const[error,setError]=useState('');
  useEffect(()=>{api('/roles').then(setRoles).catch(e=>setError(e.message))},[]);
  return <><PageTitle title="Role Based Access Control" subtitle="Assignment 5 role responsibilities and access boundaries."/><ErrorBox>{error}</ErrorBox><div className="role-cards">{roles.map(item=><section className="panel role-card" key={item.role}><span className="report-icon">♙</span><h3>{item.role}</h3><p>{item.description}</p></section>)}</div></>
}
