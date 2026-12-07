CREATE OR REPLACE FUNCTION public.initialize_crm_workspace_data(_workspace_id UUID, _owner_id UUID, _name TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE c record;
BEGIN
  FOR c IN SELECT * FROM jsonb_each('{"origem_lead":["WhatsApp","Instagram","Facebook","Portal imobiliário","Indicação","Site","Anúncio pago","Outro"],"interesse_principal":["Morar","Investir","Conhecendo opções","Ainda não definido"],"tipo_unidade":["Padrão - 64 m²","Garden - térreo","Ainda não definido"],"finalidade":["Moradia própria","Moradia com família","Investimento","Outro","Ainda não definido"],"faixa_renda":["Até R$ 5.000","R$ 5.001 a R$ 8.000","R$ 8.001 a R$ 10.000","Acima de R$ 10.000","Prefere não informar"],"forma_pagamento":["Financiamento","Financiamento + FGTS","Recursos próprios","A combinar","Ainda não definido"],"possui_fgts":["Sim","Não","Não informado"],"prazo_compra":["Imediato (até 30 dias)","1 a 3 meses","3 a 6 meses","Mais de 6 meses","Sem previsão"],"etapa_funil":["Novo lead","Primeiro contato realizado","Em qualificação","Apresentação do empreendimento","Visita agendada","Visita realizada","Proposta / negociação","Venda concluída","Perdido","Em nutrição"],"temperatura":["Quente","Morno","Frio"],"proxima_acao":["Enviar apresentação","Enviar informações de unidade","Responder dúvida","Fazer follow-up","Agendar visita","Confirmar visita","Realizar visita","Enviar proposta","Negociar","Aguardar retorno","Outro"],"visita_agendada":["Sim","Não"],"proposta_enviada":["Sim","Não"]}'::jsonb)
  LOOP
    INSERT INTO public.crm_list_options (workspace_id, owner_id, category, label, sort_order)
    SELECT _workspace_id, _owner_id, c.key, value, (ordinality-1)::integer FROM jsonb_array_elements_text(c.value) WITH ORDINALITY
    ON CONFLICT (workspace_id, category, label) DO NOTHING;
  END LOOP;
  INSERT INTO public.crm_context_items (workspace_id, owner_id, field_key, label, value, sort_order) VALUES
    (_workspace_id,_owner_id,'nome','Nome',_name,0),
    (_workspace_id,_owner_id,'endereco','Endereço','',1),
    (_workspace_id,_owner_id,'slogan','Slogan','',2),
    (_workspace_id,_owner_id,'posicionamento','Posicionamento','',3),
    (_workspace_id,_owner_id,'apartamentos_padrao','Apartamentos padrão','',4),
    (_workspace_id,_owner_id,'areas_comuns','Áreas comuns / diferenciais','',6),
    (_workspace_id,_owner_id,'exclusividade','Exclusividade','',7),
    (_workspace_id,_owner_id,'condicoes','Condições mencionadas','',8),
    (_workspace_id,_owner_id,'publico_alvo','Público-alvo','',9),
    (_workspace_id,_owner_id,'motivacoes','Motivações citadas','',10),
    (_workspace_id,_owner_id,'canal_oficial','Canal oficial','WhatsApp',11),
    (_workspace_id,_owner_id,'atencao','Atenção','Não prometer disponibilidade, preço, valorização garantida, aprovação de crédito ou condições específicas sem confirmação atualizada da equipe.',12)
  ON CONFLICT (workspace_id, field_key) DO NOTHING;
END;
$$;

DELETE FROM public.crm_context_items WHERE field_key = 'unidades_garden';