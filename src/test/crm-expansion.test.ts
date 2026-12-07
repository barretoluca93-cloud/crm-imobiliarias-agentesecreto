import { describe, expect, it } from 'vitest';
import { normalizePhone, duplicateLeadIds, retentionCutoff, goalAchievement } from '@/lib/crm-insights';
import { leadInputSchema, toLeadInsert } from '@/lib/crm-schemas';
import { parsePayload, isPublicWebhookUrl, type RecordRow } from '@/lib/operations';
import { recordsToCsv } from '@/lib/export-data';
import type { CrmLeadRow } from '@/lib/crm-constants';
const lead = (id: string, phone: string, email = '', workspace = 'account-a'): CrmLeadRow => ({ ...toLeadInsert('owner', leadInputSchema.parse({ nome: 'Cliente', whatsapp: phone, email })), id, code: id, workspace_id: workspace, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' } as CrmLeadRow);
describe('Regras imobiliárias complementares', () => {
  it('identifica duplicados por telefone brasileiro mesmo com formatações diferentes', () => {
    expect(normalizePhone('(11) 99999-1111')).toBe('5511999991111');
    expect([...duplicateLeadIds([lead('a','(11) 99999-1111'),lead('b','+55 11 99999-1111')])]).toEqual(['a','b']);
  });
  it('identifica duplicados pelo mesmo e-mail sem diferenciar maiúsculas', () => {
    expect([...duplicateLeadIds([lead('a','','CLIENTE@example.com'),lead('b','','cliente@example.com')])]).toEqual(['a','b']);
  });
  it('não mistura duplicidades entre empreendimentos e ignora contatos vazios', () => {
    expect(duplicateLeadIds([lead('a','11999991111','', 'a'),lead('b','11999991111','', 'b'),lead('c',''),lead('d','')]).size).toBe(0);
  });
  it('aplica dois meses de calendário para revisão de retenção', () => {
    expect(retentionCutoff(new Date('2026-12-07T10:00:00Z'))).toBe('2026-10-07');
    expect(retentionCutoff(new Date('2026-04-30T10:00:00Z'))).toBe('2026-02-28');
  });
  it('exige ganho e perda distintos dentro das etapas personalizadas', () => {
    expect(() => parsePayload('funis',{name:'Locação',purpose:'Locação',stages:['Novo','Fechado','Perdido'],won_stage:'Fechado',lost_stage:'Perdido'})).not.toThrow();
    expect(() => parsePayload('funis',{name:'Locação',purpose:'Locação',stages:['Novo','Fechado'],won_stage:'Fechado',lost_stage:'Fechado'})).toThrow();
  });
  it('valida proposta com imóvel, cliente, valor e validade real', () => {
    expect(() => parsePayload('propostas',{title:'Proposta',lead_id:'bad',property_id:'bad',offered_value:100,valid_until:'2026-02-30',status:'Enviada'})).toThrow();
  });
  it('bloqueia valores de imóveis negativos', () => {
    expect(() => parsePayload('imoveis',{code:'A1',title:'Apartamento',property_type:'Apartamento',purpose:'Venda',sale_price:-1,status:'Disponível'})).toThrow();
  });
  it('conta metas individuais e coletivas sem misturar corretores', () => {
    const leads = [{...lead('a',''),broker_id:'broker-a'}, {...lead('b',''),broker_id:'broker-b'}];
    const goal: RecordRow = {id:'g',metric:'Leads',starts_on:'2026-12-01',ends_on:'2026-12-31',broker_id:'broker-a'};
    expect(goalAchievement(goal,leads,[],[],[])).toBe(1);
    expect(goalAchievement({...goal,broker_id:null},leads,[],[],[])).toBe(2);
  });
  it('impede destinos privados, credenciais em URLs e hosts não autorizados', () => {
    expect(isPublicWebhookUrl('https://empresa.n8n.cloud/webhook/abc')).toBe(true);
    expect(isPublicWebhookUrl('https://127.0.0.1/webhook')).toBe(false);
    expect(isPublicWebhookUrl('https://evil.example/webhook')).toBe(false);
    expect(isPublicWebhookUrl('https://user:secret@empresa.n8n.cloud/webhook')).toBe(false);
  });
  it('exporta contatos protegendo planilhas contra fórmulas executáveis', () => {
    expect(recordsToCsv([{nome:'=IMPORTXML("bad")',telefone:'11999991111'}])).toContain("'=");
  });
});