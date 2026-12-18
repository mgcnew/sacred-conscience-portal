-- Perguntas novas da ficha de saúde. Todas opcionais: fichas antigas continuam
-- válidas e ninguém precisa refazer nada.
alter table public.anamneses
  -- Condição que não está na lista (tireoide, enxaqueca, labirintite...).
  add column if not exists outras_condicoes text,
  -- Esquizofrenia, transtorno bipolar ou psicose em parente de sangue.
  add column if not exists historico_familiar_psiquiatrico boolean not null default false,
  -- Acompanhamento com psicólogo ou psiquiatra hoje.
  add column if not exists acompanhamento_psicologico boolean not null default false,
  -- Como a pessoa está chegando: luto, separação, uma fase difícil.
  add column if not exists momento_atual text;

comment on column public.anamneses.outras_condicoes is 'Outra condição de saúde, em texto livre.';
comment on column public.anamneses.historico_familiar_psiquiatrico is 'Parente de sangue com esquizofrenia, transtorno bipolar ou psicose.';
comment on column public.anamneses.acompanhamento_psicologico is 'Faz acompanhamento com psicólogo ou psiquiatra hoje.';
comment on column public.anamneses.momento_atual is 'Como a pessoa está chegando emocionalmente, em texto livre.';
