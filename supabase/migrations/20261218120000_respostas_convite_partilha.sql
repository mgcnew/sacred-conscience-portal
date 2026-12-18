-- A resposta ao convite "Como foi sua experiência?" ficava só no
-- localStorage do aparelho: quem dizia "não quero partilhar" voltava a ser
-- perguntado no celular, no PWA reinstalado ou em outro navegador, e o push
-- das 22h continuava chegando. Agora a resposta vive no banco, por pessoa e
-- por cerimônia, e todo canal que convida consulta esta tabela.

CREATE TABLE IF NOT EXISTS public.partilha_respostas (
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cerimonia_id UUID NOT NULL REFERENCES public.cerimonias(id) ON DELETE CASCADE,
  -- 'recusada': não perguntar mais sobre esta cerimônia
  -- 'adiada':   perguntar de novo a partir de adiada_ate
  resposta     TEXT NOT NULL CHECK (resposta IN ('recusada', 'adiada')),
  adiada_ate   TIMESTAMPTZ,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, cerimonia_id),
  CHECK (resposta <> 'adiada' OR adiada_ate IS NOT NULL)
);

-- A chave primária já cobre buscas por user_id; este cobre a FK da cerimônia.
CREATE INDEX IF NOT EXISTS partilha_respostas_cerimonia_idx
  ON public.partilha_respostas (cerimonia_id);

COMMENT ON TABLE public.partilha_respostas IS
  'Resposta de cada pessoa ao convite para partilhar sobre uma cerimônia.';

ALTER TABLE public.partilha_respostas ENABLE ROW LEVEL SECURITY;

-- Cada pessoa lê e grava só as próprias respostas.
DROP POLICY IF EXISTS "partilha_respostas_select_own" ON public.partilha_respostas;
CREATE POLICY "partilha_respostas_select_own" ON public.partilha_respostas
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "partilha_respostas_insert_own" ON public.partilha_respostas;
CREATE POLICY "partilha_respostas_insert_own" ON public.partilha_respostas
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "partilha_respostas_update_own" ON public.partilha_respostas;
CREATE POLICY "partilha_respostas_update_own" ON public.partilha_respostas
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "partilha_respostas_delete_own" ON public.partilha_respostas;
CREATE POLICY "partilha_respostas_delete_own" ON public.partilha_respostas
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
