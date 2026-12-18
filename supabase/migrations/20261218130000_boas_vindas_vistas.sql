-- As boas-vindas (o tour de 4 passos e a da ficha de anamnese) guardavam
-- "já vi" só no localStorage do aparelho: em outro celular, no PWA
-- reinstalado ou no navegador, quem já é da casa via tudo de novo.
-- Agora fica no banco, por pessoa e por etapa.

CREATE TABLE IF NOT EXISTS public.boas_vindas_vistas (
  user_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- 'tour':     o passo a passo de boas-vindas
  -- 'anamnese': o aviso sobre a ficha de anamnese
  etapa    TEXT NOT NULL CHECK (etapa IN ('tour', 'anamnese')),
  visto_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, etapa)
);

COMMENT ON TABLE public.boas_vindas_vistas IS
  'Quais telas de boas-vindas cada pessoa já viu, para não repetir em outro aparelho.';

ALTER TABLE public.boas_vindas_vistas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "boas_vindas_vistas_select_own" ON public.boas_vindas_vistas;
CREATE POLICY "boas_vindas_vistas_select_own" ON public.boas_vindas_vistas
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "boas_vindas_vistas_insert_own" ON public.boas_vindas_vistas;
CREATE POLICY "boas_vindas_vistas_insert_own" ON public.boas_vindas_vistas
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "boas_vindas_vistas_update_own" ON public.boas_vindas_vistas;
CREATE POLICY "boas_vindas_vistas_update_own" ON public.boas_vindas_vistas
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Quem já tem conta já passou pelas boas-vindas no primeiro login (é
-- quando elas abrem). Sem isto, todo mundo veria tudo de novo uma vez,
-- no primeiro acesso depois desta mudança.
INSERT INTO public.boas_vindas_vistas (user_id, etapa)
SELECT u.id, e.etapa
FROM auth.users u
CROSS JOIN (VALUES ('tour'), ('anamnese')) AS e(etapa)
ON CONFLICT DO NOTHING;
