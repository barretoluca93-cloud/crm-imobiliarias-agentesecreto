CREATE FUNCTION public.initialize_crm_workspace(uid uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; item record;
BEGIN
FOR c IN SELECT * FROM jsonb_each('{"origem_lead":["WhatsApp","Instagram","Facebook","Portal imobiliário","Indicação","Site","Anúncio pago","Outro"],"interesse_principal":["Morar","Investir","Conhecendo opções","Ainda não definido"],"tipo_unidade":["Padrão - 64 m²","Garden - térreo","Ainda não definido"],"finalidade":["Moradia própria","Moradia com família","Investimento","Outro","Ainda não definido"],"faixa_renda":["Até R$ 5.000","R$ 5.001 a R$ 8.000","R$ 8.001 a R$ 10.000","Acima de R$ 10.000","Prefere não informar"],"forma_pagamento":["Financiamento","Financiamento + FGTS","Recursos próprios","A combinar","Ainda não definido"],"possui_fgts":["Sim","Não","Não informado"],"prazo_compra":["Imediato (até 30 dias)","1 a 3 meses","3 a 6 meses","Mais de 6 meses","Sem previsão"],"etapa_funil":["Novo lead","Primeiro contato realizado","Em qualificação","Apresentação do empreendimento","Visita agendada","Visita realizada","Proposta / negociação","Venda concluída","Perdido","Em nutrição"],"temperatura":["Quente","Morno","Frio"],"proxima_acao":["Enviar apresentação","Enviar informações de unidade","Responder dúvida","Fazer follow-up","Agendar visita","Confirmar visita","Realizar visita","Enviar proposta","Negociar","Aguardar retorno","Outro"],"visita_agendada":["Sim","Não"],"proposta_enviada":["Sim","Não"]}'::jsonb)
LOOP
 INSERT INTO public.crm_list_options (owner_id,category,label,sort_order)
 SELECT uid,c.key,value,(ordinality-1)::integer FROM jsonb_array_elements_text(c.value) WITH ORDINALITY
 ON CONFLICT (owner_id,category,label) DO NOTHING;
END LOOP;
INSERT INTO public.crm_context_items(owner_id,field_key,label,value,sort_order) VALUES
(uid,'nome','Nome','SkyTower Jacaré',0),
(uid,'endereco','Endereço','Rua Rio Grande do Sul, nº 69, bairro Jacaré',1),
(uid,'slogan','Slogan','Viva esse horizonte',2),
(uid,'posicionamento','Posicionamento','Lançamento imobiliário exclusivo no bairro Jacaré',3),
(uid,'apartamentos_padrao','Apartamentos padrão','64 m²; 2 dormitórios, sendo 1 suíte; 1 vaga de garagem; varanda gourmet',4),
(uid,'unidades_garden','Unidades garden','4 unidades no térreo; indicadas no material como interessantes para famílias com pets e para quem valoriza espaço e praticidade',5),
(uid,'areas_comuns','Áreas comuns / diferenciais','Salão de festas; vista destacada; altura ou recuo diferenciado em relação aos edifícios vizinhos; conceito arquitetônico ligado ao horizonte',6),
(uid,'exclusividade','Exclusividade','Material posiciona o SkyTower como único empreendimento com esse perfil no bairro Jacaré',7),
(uid,'condicoes','Condições mencionadas','Condições especiais no lançamento; entrada facilitada; possibilidade de utilizar FGTS',8),
(uid,'publico_alvo','Público-alvo','Classe média; renda familiar média estimada de aproximadamente R$ 8.000',9),
(uid,'motivacoes','Motivações citadas','Segurança, bem-estar familiar, modernidade, praticidade, exclusividade, diferenciação e valorização pessoal',10),
(uid,'canal_oficial','Canal oficial','WhatsApp',11),
(uid,'atencao','Atenção','Não prometer disponibilidade, preço, valorização garantida, aprovação de crédito ou condições específicas sem confirmação atualizada da equipe.',12)
ON CONFLICT(owner_id,field_key) DO NOTHING;
END; $$;
REVOKE ALL ON FUNCTION public.initialize_crm_workspace(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_crm_workspace(uuid) TO service_role;
CREATE FUNCTION public.on_crm_user_created() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN PERFORM public.initialize_crm_workspace(NEW.id); RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION public.on_crm_user_created() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER crm_user_workspace AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.on_crm_user_created();
SELECT public.initialize_crm_workspace(id) FROM auth.users WHERE id IS NOT NULL;
CREATE FUNCTION public.record_crm_api_request(key_id uuid) RETURNS void LANGUAGE sql SET search_path = public AS $$ UPDATE public.crm_api_keys SET request_count = request_count + 1,last_used_at = now() WHERE id = key_id AND is_active; $$;
REVOKE ALL ON FUNCTION public.record_crm_api_request(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_crm_api_request(uuid) TO service_role;