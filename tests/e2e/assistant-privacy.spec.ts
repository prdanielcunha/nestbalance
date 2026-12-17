import { test, expect } from '@playwright/test';

test('late assistant results cannot appear under another scope and source totals stay masked',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('nestbalance-financial-view','household');
    localStorage.setItem('nestbalance-values-hidden-v1','true');
  });
  let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const answer=(view:string,title:string)=>({ok:true,grounded:true,locale:'pt-BR',view,asOf:'2026-12-16T12:00:00Z',answer:{
    intent:'available_now',title,summary:'Resumo de teste',answerMinor:123456,
    sources:[{id:'fixture',kind:'account',label:'Conta de teste',amountMinor:123456,detail:'Fonte de teste'}],cards:[],suggestions:[]
  }});
  await page.route('**/api/assistant/answer',async route=>{
    const {view}=route.request().postDataJSON();
    if(view==='household') await gate;
    try{await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(answer(view,view==='household'?'Resposta antiga do Lar':'Resposta Pessoal atual'))});}catch{ /* aborted request */ }
  });
  await page.goto('/assistant?e2eAuth=1');
  const input=page.locator('textarea');
  await input.fill('Quanto tenho disponível?');
  const sent=page.waitForRequest(req=>req.url().endsWith('/api/assistant/answer')&&req.method()==='POST');
  await input.press('Enter');
  await sent;
  await page.getByRole('button',{name:/^Pessoal/}).click();
  release();
  await input.press('Enter');
  await expect(page.getByRole('heading',{name:'Resposta Pessoal atual'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Resposta antiga do Lar'})).toHaveCount(0);
  const total=page.locator('.assistant-source-foot');
  await expect(total.getByLabel('Valor oculto')).toBeVisible();
  await expect(total).not.toContainText('1.234,56');
  await page.getByRole('button',{name:'Mostrar todos os valores'}).click();
  await expect(total).toContainText('1.234,56');
});
