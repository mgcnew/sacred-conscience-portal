-- Precisa de 20261218120000_respostas_convite_partilha.sql aplicada antes.
--
-- Chave do push: a send-push-notification publicada (v10) ainda aceita a
-- chave anon, mas a versão no repositório (commit 111c57c) passa a exigir a
-- service_role. Para o push não quebrar quando ela for publicada, o job usa o
-- segredo service_role_key do Vault se existir e, se não, a chave anon de hoje.
-- Para criar o segredo, uma vez, no SQL Editor:
--   SELECT vault.create_secret('<SERVICE_ROLE_KEY>', 'service_role_key');

-- O push das 22h agora:
--  * pula quem recusou partilhar sobre a cerimônia;
--  * usa a data de Brasília. O job roda às 01h UTC (22h BRT), quando
--    CURRENT_DATE em UTC já é o dia seguinte; comparar com CURRENT_DATE
--    convidava para a cerimônia de amanhã, que ainda não aconteceu.
CREATE OR REPLACE FUNCTION public.enviar_convites_partilha()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inscricao RECORD;
  hoje_brt DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  FOR inscricao IN
    SELECT i.id, i.user_id, i.cerimonia_id, c.nome AS cerimonia_nome
    FROM inscricoes i
    JOIN cerimonias c ON c.id = i.cerimonia_id
    WHERE c.data = hoje_brt
      AND i.convite_partilha_enviado = FALSE
      AND i.pago = TRUE
      AND COALESCE(i.cancelada, FALSE) = FALSE
      AND NOT EXISTS (
        SELECT 1 FROM partilha_respostas r
        WHERE r.user_id = i.user_id
          AND r.cerimonia_id = i.cerimonia_id
          AND r.resposta = 'recusada'
      )
  LOOP
    INSERT INTO notificacoes (user_id, tipo, titulo, mensagem, url, dados)
    VALUES (
      inscricao.user_id,
      'convite_partilha',
      'Como foi sua experiência?',
      'Se quiser, conte como foi sua cerimônia. Sua partilha pode acolher quem ainda vai chegar.',
      '/partilhas',
      jsonb_build_object(
        'cerimonia_id', inscricao.cerimonia_id,
        'cerimonia_nome', inscricao.cerimonia_nome,
        'inscricao_id', inscricao.id
      )
    );

    UPDATE inscricoes
    SET convite_partilha_enviado = TRUE,
        convite_partilha_enviado_em = NOW()
    WHERE id = inscricao.id;

    PERFORM net.http_post(
      url := 'https://llwtmvpcrnjxmruxzzgb.supabase.co/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || COALESCE(
          (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1),
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxsd3RtdnBjcm5qeG1ydXh6emdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUxNDUzNTIsImV4cCI6MjA4MDcyMTM1Mn0.lKuVg8Yj4cmRz3PJMprtCvLjHJ5HksV7XaXXzXXcl-w'
        )
      ),
      body := jsonb_build_object(
        'userId', inscricao.user_id::text,
        'title', 'Como foi sua experiência?',
        'message', 'Se quiser, conte como foi sua cerimônia.',
        'url', '/partilhas?cerimonia=' || inscricao.cerimonia_id::text
      )
    );
  END LOOP;
END;
$$;

-- Só o pg_cron (postgres) roda o job; pela API, qualquer pessoa, até sem
-- login, conseguia disparar os convites e o push via /rest/v1/rpc.
REVOKE EXECUTE ON FUNCTION public.enviar_convites_partilha() FROM PUBLIC, anon, authenticated;
