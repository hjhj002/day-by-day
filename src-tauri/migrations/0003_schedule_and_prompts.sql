alter table tasks add column if not exists end_time time;

create table if not exists task_prompt_log (
    task_id uuid not null references tasks(id) on delete cascade,
    prompt_date date not null,
    prompted_at timestamptz not null default now(),
    primary key (task_id, prompt_date)
);
