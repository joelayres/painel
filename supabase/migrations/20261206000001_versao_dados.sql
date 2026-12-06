-- Hora da última alteração no que as rotas de leitura do Painel devolvem (vagas para o Financeiro).
-- Quem lê pergunta essa hora (rota /api/versao, barata) e só refaz a leitura pesada quando ela muda.
create table if not exists versao_dados (
  id int primary key default 1 check (id = 1),
  alterado_em timestamptz not null default now()
);
insert into versao_dados (id) values (1) on conflict (id) do nothing;

-- Só o servidor lê (cliente admin): RLS ligado e nenhuma política.
alter table versao_dados enable row level security;

-- Por linha, para não marcar comando que não mudou nada (update sem linha ou com os mesmos valores).
-- Na mesma transação marca uma vez só (marca local da transação, que some no commit).
create or replace function public.marcar_versao_dados() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old is not distinct from new then return null; end if;
  if current_setting('app.versao_dados_marcada', true) = '1' then return null; end if;
  perform set_config('app.versao_dados_marcada', '1', true);
  update versao_dados set alterado_em = clock_timestamp() where id = 1;
  return null;
end $$;

-- As tabelas que carregarPainel/carregarProjetos leem.
do $$
declare t text;
begin
  foreach t in array array['vagas', 'vaga_conclusoes', 'vaga_motivos', 'projeto_etapas', 'projetos', 'ondas', 'feriados', 'gestores', 'clientes', 'cliente_duracoes'] loop
    execute format('drop trigger if exists marcar_versao_dados on %I', t);
    execute format('create trigger marcar_versao_dados after insert or update or delete on %I for each row execute function public.marcar_versao_dados()', t);
  end loop;
end $$;
