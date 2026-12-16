import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('authenticated universal search respects scope changes and renders without overflow',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('nestbalance-financial-view','household'));
  await page.route('**/api/search',async route=>{
    const request=route.request().postDataJSON();
    expect(request.householdId).toBe('e2e-household');
    const results=request.view==='household'?[{id:'fixture',type:'movement',label:'Mercado de teste',secondary:null,href:'/movements'}]:[];
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,results,coverage:'recent',moreResults:false})});
  });
  await page.goto('/search?e2eAuth=1');
  await expect(page.getByRole('heading',{name:'Encontre na sua vida financeira'})).toBeVisible();
  const search=page.getByRole('searchbox',{name:'O que procura?'});
  await search.fill('mercado');
  await expect(page.getByRole('link',{name:/Mercado de teste/})).toBeVisible();
  await page.getByRole('button',{name:/^Pessoal/}).click();
  await expect(page.getByRole('link',{name:/Mercado de teste/})).toHaveCount(0);
  await expect(page.getByText('Nada encontrado nos registros recentes.')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  const axe=await new AxeBuilder({page}).analyze();
  expect(axe.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);
});
