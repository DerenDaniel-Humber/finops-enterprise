// @vitest-environment jsdom
import React from 'react';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
import { cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter,Route,Routes } from 'react-router-dom';
import App from '../App';
import { IntegrationConfiguration } from './IntegrationPages';
import { ReportDetail,ReportsOverview } from './ReportPages';

const response=(payload,status=200)=>({ok:status>=200&&status<300,status,headers:{get:()=> 'application/json'},json:async()=>payload});
beforeEach(()=>{
  localStorage.setItem('actorId','ACTOR-SYSTEM-001');
  vi.stubGlobal('fetch',vi.fn(async(url,options={})=>{
    const value=String(url);
    if(value.includes('/integrations/configuration'))return response({serviceName:'Simulated Financial Service',baseUrl:'http://financial-service:4100',timeoutMs:5000,authenticationType:'None (simulated service)',enabled:true});
    if(value.includes('/reports/overview'))return response({financial:{transactionVolume:4,inflows:{CAD:1200},outflows:{CAD:1200}},transactions:{transactionCount:4},clients:{totalClients:5},risks:{assessments:4},approvals:{pending:1},integrations:{totalRequests:3}});
    if(value.includes('/reports/transactions'))return response({summary:{transactionCount:1,byStatus:{Completed:1}},charts:{byStatus:[{label:'Completed',value:1}]},records:[{transactionId:'TXN-1',status:'Completed',currency:'CAD'}]});
    return response({});
  }));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();localStorage.clear();});

describe('Assignment 5 reporting and integration screens',()=>{
  it('requires sign-in and uses the authenticated session instead of a role selector',async()=>{
    vi.stubGlobal('fetch',vi.fn(async(url,options={})=>{
      if(String(url).endsWith('/auth/me'))return response({error:{message:'Sign in required'}},401);
      if(String(url).endsWith('/auth/session'))return response({actor:{actorId:'ACTOR-MANAGER-001',name:'Taylor Reed',role:'Manager'}});
      return response({});
    }));
    render(<MemoryRouter><App/></MemoryRouter>);
    const user=userEvent.setup();
    await user.type(await screen.findByLabelText('Actor ID'),'ACTOR-MANAGER-001');
    await user.type(screen.getByLabelText('Password'),'demo-password');
    await user.click(screen.getByRole('button',{name:'Sign in'}));
    expect(await screen.findByText('Taylor Reed')).toBeTruthy();
    expect(screen.queryByLabelText('Demo application identity')).toBeNull();
    expect(fetch.mock.calls.some(([,options])=>options?.credentials==='include')).toBe(true);
  });
  it('shows all six report categories returned by the reporting overview',async()=>{
    render(<MemoryRouter initialEntries={['/reports']}><Routes><Route path="/reports" element={<ReportsOverview actor="ACTOR-SYSTEM-001"/>}/></Routes></MemoryRouter>);
    expect(await screen.findByRole('link',{name:/financial report/i})).toBeTruthy();
    for(const label of ['Transaction Report','Client Report','Risk Report','Approval Report','Integration Report'])expect(screen.getByRole('link',{name:new RegExp(label,'i')})).toBeTruthy();
  });
  it('refreshes report data when status and date filters change',async()=>{
    render(<MemoryRouter initialEntries={['/reports/transactions']}><Routes><Route path="/reports/:type" element={<ReportDetail actor="ACTOR-SYSTEM-001"/>}/></Routes></MemoryRouter>);
    await screen.findByText('TXN-1');
    fireEvent.change(screen.getByRole('combobox',{name:/transaction status/i}),{target:{value:'Completed'}});
    fireEvent.change(screen.getByLabelText('From'),{target:{value:'2026-01-01'}});
    await waitFor(()=>expect(fetch.mock.calls.some(([url])=>String(url).includes('status=Completed')&&String(url).includes('from=2026-01-01'))).toBe(true));
  });
  it('submits validated service configuration from the configuration form',async()=>{
    const user=userEvent.setup();
    render(<MemoryRouter><IntegrationConfiguration actor="ACTOR-SYSTEM-001"/></MemoryRouter>);
    const url=await screen.findByLabelText(/service url/i);
    fireEvent.change(url,{target:{value:'http://financial-service:4100'}});
    await user.click(screen.getByRole('button',{name:/save configuration/i}));
    await waitFor(()=>expect(fetch.mock.calls.some(([,options])=>options?.method==='PUT')).toBe(true));
  });
});
