-- Abrir e fechar inscrições de uma cerimônia sem precisar editá-la nem excluí-la.
-- Começa aberta, como sempre foi.
alter table public.cerimonias
  add column if not exists inscricoes_abertas boolean not null default true;

comment on column public.cerimonias.inscricoes_abertas is
  'Quando false, novas inscrições são recusadas (admin ainda pode inscrever).';

-- A trava fica no banco, não só na tela: uma inscrição feita por fora do app
-- numa cerimônia fechada também é recusada. Admin passa, para poder inscrever
-- alguém manualmente.
create or replace function public.recusar_inscricao_fechada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.cerimonias c
    where c.id = new.cerimonia_id and c.inscricoes_abertas = false
  ) and not public.is_admin() then
    raise exception 'As inscrições desta cerimônia estão fechadas.'
      using errcode = 'P0001', hint = 'inscricoes_fechadas';
  end if;
  return new;
end;
$$;

drop trigger if exists inscricoes_recusar_fechada on public.inscricoes;
create trigger inscricoes_recusar_fechada
  before insert on public.inscricoes
  for each row execute function public.recusar_inscricao_fechada();
